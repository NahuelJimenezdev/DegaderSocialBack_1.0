const Grupo = require('../models/grupos.model')
const { ROLES } = require('../constants/roles')

exports.list = async (req, res) => {
  const limit = parseInt(req.query.limit) || 20
  const skip = parseInt(req.query.skip) || 0
  // Sólo listar grupos activos. También incluir documentos antiguos sin el campo `estado` para compatibilidad.
  const items = await Grupo.find({ $or: [{ estado: 'active' }, { estado: { $exists: false } }] }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean()
  // agregar conteo miembros
  const enriched = items.map(g => ({ ...g, miembrosCount: (g.members || []).length }))
  res.json(enriched)
}

exports.get = async (req, res) => {
  const id = req.params.id
  try {
    const grupo = await fetchGrupoWithOptionalPopulate(id)
    if (!grupo) return res.status(404).json({ error: 'No encontrado' })
    return res.json(grupo)
  } catch (err) {
    console.error('Error fetching grupo id=', id, err && err.message, err && err.stack)
    // Mongoose CastError likely means invalid id
    if (err && err.name === 'CastError') return res.status(400).json({ error: 'ID inválido' })
    return res.status(500).json({ error: 'Error interno' })
  }
}

exports.create = async (req, res) => {
  const payload = req.body
  console.log('📥 Payload recibido en create grupo:', payload)
  console.log('👤 Usuario autenticado:', req.user ? req.user._id : 'NO USER')
  // if user present, add as owner
  const g = new Grupo(payload)
  try {
    if (req.user && req.user._id) {
      g.members = g.members || []
      g.members.push({ user: req.user._id, role: ROLES.OWNER })
    }
    // if payload contains icon info, persist icon name into meta
    // For image uploads we prefer saving the file on disk via the multipart endpoint
    // frontend should call POST /api/grupos/:id/avatar after group creation when user selected a file
    if (payload && payload.icon) {
      try {
        if (payload.icon.type === 'icon' && payload.icon.name) {
          g.meta = g.meta || {}
          g.meta.iconName = payload.icon.name
        }
        // If payload.icon.type === 'image' we skip storing dataURI here to avoid large DB payloads
        // and rely on the upload endpoint which will write the file to /uploads/grupos/:id.ext
      } catch (e) {
        console.error('Error saving payload.icon into Grupo:', e && e.message)
      }
    }
    await g.save()
    const obj = g.toObject()
    obj.miembrosCount = (obj.members || []).length
    res.status(201).json(obj)
  } catch (err) {
    console.error('Error creating grupo:', err && err.message)
    console.error('Error completo:', err)
    // Manejar errores de validación de Mongoose
    if (err.name === 'ValidationError') {
      const errors = Object.values(err.errors).map(e => e.message)
      return res.status(400).json({ error: 'Datos inválidos', detalles: errors })
    }
    return res.status(500).json({ error: 'Error interno al crear grupo' })
  }
}

exports.update = async (req, res) => {
  const { id } = req.params
  const { nombre, descripcion, tipo } = req.body
  const user = req.user
  if (!user) return res.status(401).json({ error: 'No autorizado' })

  try {
    const grupo = await Grupo.findById(id)
    if (!grupo) return res.status(404).json({ error: 'Grupo no encontrado' })
    if (!canManageGroup(user, grupo)) return res.status(403).json({ error: 'Permisos insuficientes' })

    // Actualizar solo los campos permitidos
    if (nombre !== undefined) grupo.nombre = nombre
    if (descripcion !== undefined) grupo.descripcion = descripcion
    if (tipo !== undefined && ['normal', 'fundacion', 'iglesia'].includes(tipo)) {
      grupo.tipo = tipo
    }

    await grupo.save()

    // Poblar y devolver grupo actualizado
    const populated = await fetchGrupoWithOptionalPopulate(id)
    res.json(populated || grupo)
  } catch (err) {
    console.error('Error updating grupo:', err && err.message)
    return res.status(500).json({ error: 'Error interno al actualizar grupo' })
  }
}

exports.requestJoin = async (req, res) => {
  const { id } = req.params
  const userId = req.user && req.user._id
  if (!userId) return res.status(401).json({ error: 'No autorizado' })
  const grupo = await fetchGrupoWithOptionalPopulate(id)
  if (!grupo) return res.status(404).json({ error: 'Grupo no encontrado' })
  const payload = req.body || {}
  // evitar duplicadas: si ya hay una solicitud pendiente, no crear otra
  const exists = (grupo.joinRequests || []).some(r => String(r.user) === String(userId) && r.status === 'pending')
  if (exists) return res.status(400).json({ error: 'Ya existe una solicitud pendiente' })
  grupo.joinRequests.push({ user: userId, payload })
  await grupo.save()
  // notify via socket to group members / owners
  try {
    const { emitirSolicitudIngreso } = require('../sockets/index')
    emitirSolicitudIngreso(grupo._id, {
      userId,
      userName: req.user.primernombreUsuario + ' ' + req.user.primerapellidoUsuario,
      payload
    })
  } catch (e) {
    console.error('Socket notify failed for join request', e && e.message)
  }
  res.json({ ok: true })
}

const canManageGroup = (user, grupo) => {
  if (!user) return false
  // roles globales permitidos
  const allowedGlobal = [ROLES.ADMIN, ROLES.MODERATOR, ROLES.OWNER]
  if (allowedGlobal.includes(user.role) || allowedGlobal.includes(user.rolUsuario)) return true
  // si es miembro del grupo, comprobar su role dentro del grupo
  const member = (grupo.members || []).find(m => String(m.user?._id || m.user) === String(user._id))
  if (!member) return false
  if (allowedGlobal.includes(member.role)) return true
  return false
}

// Helper: intenta usar .populate() si el Query lo soporta; en entornos de test
// donde los stubs pueden devolver objetos simples, cae de vuelta a un
// findById simple que puede estar stubbeado.
async function fetchGrupoWithOptionalPopulate(id) {
  try {
    const q = Grupo.findById(id);
    if (q && typeof q.populate === 'function') {
      return await q
        .populate({
          path: 'members.user',
          model: 'usuarios',
          select: 'primernombreUsuario primerapellidoUsuario correoUsuario perfil fechaNacimientoUsuario',
        })
        .populate({
          path: 'joinRequests.user',
          select: 'primernombreUsuario primerapellidoUsuario correoUsuario perfil'
        })
        .then((grupo) => {
          console.log('Grupo poblado, joinRequests:', grupo.joinRequests)
          // normalize members to include convenient fields
          grupo.members = grupo.members.map((member) => {
            const user = member.user;
            return {
              ...member,
              fullName: `${user.primernombreUsuario} ${user.primerapellidoUsuario}`,
              avatar: user.perfil?.perfilUsuario,
              birthdate: user.fechaNacimientoUsuario,
            };
          });
          // normalize joinRequests: ensure payload and user presentation
          grupo.joinRequests = (grupo.joinRequests || []).map(req => {
            const user = req.user
            return {
              _id: req._id,
              user: user && (user.primernombreUsuario ? user : user),
              payload: req.payload,
              status: req.status,
              createdAt: req.createdAt
            }
          })
          return grupo;
        });
    }
  } catch (e) {
    console.error('Error populating grupo:', e);
  }
  return await Grupo.findById(id);
}

exports.approveJoin = async (req, res) => {
  const { id, requestId } = req.params
  const user = req.user
  const grupo = await fetchGrupoWithOptionalPopulate(id)
  if (!grupo) return res.status(404).json({ error: 'Grupo no encontrado' })
  if (!canManageGroup(user, grupo)) return res.status(403).json({ error: 'Permisos insuficientes' })
  const reqItem = grupo.joinRequests.id(requestId)
  if (!reqItem) return res.status(404).json({ error: 'Solicitud no encontrada' })
  reqItem.status = 'approved'
  // evitar duplicados y añadir como member con role por defecto
  if (!grupo.members.some(m => String(m.user) === String(reqItem.user))) {
    grupo.members.push({ user: reqItem.user, role: ROLES.MEMBER })
  }
  // eliminar la solicitud aprobada de joinRequests
  grupo.joinRequests.pull(requestId)
  await grupo.save()
  res.json({ ok: true })
}

exports.rejectJoin = async (req, res) => {
  const { id, requestId } = req.params
  const user = req.user
  const grupo = await Grupo.findById(id)
  if (!grupo) return res.status(404).json({ error: 'Grupo no encontrado' })
  if (!canManageGroup(user, grupo)) return res.status(403).json({ error: 'Permisos insuficientes' })
  const reqItem = grupo.joinRequests.id(requestId)
  if (!reqItem) return res.status(404).json({ error: 'Solicitud no encontrada' })
  reqItem.status = 'rejected'
  // eliminar la solicitud rechazada de joinRequests
  grupo.joinRequests.pull(requestId)
  await grupo.save()
  res.json({ ok: true })
}

// Miembro sale del grupo
exports.leave = async (req, res) => {
  const { id } = req.params
  const user = req.user
  if (!user) return res.status(401).json({ error: 'No autorizado' })
  const grupo = await Grupo.findById(id)
  if (!grupo) return res.status(404).json({ error: 'Grupo no encontrado' })
  // remover miembro
  const before = (grupo.members || []).length
  const leavingMember = (grupo.members || []).find(m => String(m.user) === String(user._id))
  if (!leavingMember) return res.status(400).json({ error: 'No eres miembro de este grupo' })

  // Si quien sale es propietario, transferir propiedad si hay otros miembros
  const isLeavingOwner = leavingMember.role === ROLES.OWNER

  // remover al miembro
  grupo.members = (grupo.members || []).filter(m => String(m.user) !== String(user._id))

  if (isLeavingOwner) {
    // intentar promover a otro miembro: primero admin, luego el primer miembro disponible
    const admins = (grupo.members || []).filter(m => m.role === ROLES.ADMIN)
    let newOwner = null
    if (admins.length > 0) {
      newOwner = admins[0]
    } else if ((grupo.members || []).length > 0) {
      newOwner = grupo.members[0]
    }

    if (newOwner) {
      // asignar rol owner al nuevoOwner
      newOwner.role = ROLES.OWNER
    } else {
      // no quedan miembros, marcamos el grupo como deleted para evitar grupos huérfanos
      grupo.estado = 'deleted'
    }
  }

  await grupo.save()
  return res.json({ ok: true })
}

// Eliminar grupo (soft delete) — sólo administradores/propietarios
exports.deleteGroup = async (req, res) => {
  const { id } = req.params
  const user = req.user
  if (!user) return res.status(401).json({ error: 'No autorizado' })
  const grupo = await Grupo.findById(id)
  if (!grupo) return res.status(404).json({ error: 'Grupo no encontrado' })
  if (!canManageGroup(user, grupo)) return res.status(403).json({ error: 'Permisos insuficientes' })
  // If owner tries to delete and there are other members, offer transfer opportunity
  const isUserOwner = (grupo.members || []).some(m => String(m.user) === String(user._id) && m.role === ROLES.OWNER)
  const otherMembers = (grupo.members || []).filter(m => String(m.user) !== String(user._id))
  const force = req.query && req.query.force === 'true'

  if (isUserOwner && otherMembers.length > 0 && !force) {
    // Try to return populated candidates if possible
    let populatedGrupo = null
    try {
      populatedGrupo = await fetchGrupoWithOptionalPopulate(id)
    } catch (e) {
      populatedGrupo = null
    }
    const candidates = (populatedGrupo && populatedGrupo.members)
      ? (populatedGrupo.members || []).filter(m => String(m.user?._id || m.user) !== String(user._id)).map(m => ({ user: m.user, role: m.role }))
      : otherMembers.map(m => ({ user: m.user, role: m.role }))
    return res.status(409).json({ error: 'Existen otros miembros. Transferir propiedad antes de eliminar o usar ?force=true para forzar.', candidates })
  }

  grupo.estado = 'deleted'
  await grupo.save()
  // Ensure usuarios no conserven referencias huérfanas al grupo eliminado
  try {
    const Usuario = require('../models/usuarios.model')
    await Usuario.updateMany({ grupos: grupo._id }, { $pull: { grupos: grupo._id } })
    console.log('[grupos.controller] deleteGroup: removed group ref from usuarios.grupos for groupId=', grupo._id)
  } catch (e) {
    console.warn('[grupos.controller] deleteGroup: failed to cleanup usuarios.grupos', e && e.message)
  }
  return res.json({ ok: true })
}

// Transferir propiedad del grupo a otro miembro
exports.transferOwnership = async (req, res) => {
  const { id } = req.params
  const { newOwnerId } = req.body || {}
  const user = req.user
  if (!user) return res.status(401).json({ error: 'No autorizado' })
  if (!newOwnerId) return res.status(400).json({ error: 'newOwnerId requerido' })
  const grupo = await Grupo.findById(id)
  if (!grupo) return res.status(404).json({ error: 'Grupo no encontrado' })
  if (!canManageGroup(user, grupo)) return res.status(403).json({ error: 'Permisos insuficientes' })

  // newOwner must be member
  const member = (grupo.members || []).find(m => String(m.user) === String(newOwnerId))
  if (!member) return res.status(400).json({ error: 'El nuevo propietario debe ser miembro del grupo' })

  // find current owner and demote
  const currentOwner = (grupo.members || []).find(m => m.role === ROLES.OWNER)
  if (currentOwner && String(currentOwner.user) === String(newOwnerId)) {
    return res.status(400).json({ error: 'El usuario ya es propietario' })
  }

  if (currentOwner) {
    // demote current owner to admin
    currentOwner.role = ROLES.ADMIN
  }

  member.role = ROLES.OWNER
  await grupo.save()
  console.log('[grupos.controller] transferOwnership: post-save grupo.members=', (grupo.members || []).map(m => ({ user: String(m.user), role: m.role })))
  console.log('[grupos.controller] transferOwnership: newOwnerId received=', newOwnerId, 'typeof=', typeof newOwnerId)
  // Ensure usuarios.grupos is consistent: add the group to all current members' `grupos` array
  let newOwnerForResponse = null
  try {
    const Usuario = require('../models/usuarios.model')
    const mongoose = require('mongoose')

    // Prefer working with a populated version of the group so we have access to user objects
    let populatedGrupo = null
    try {
      populatedGrupo = await fetchGrupoWithOptionalPopulate(id)
    } catch (e) {
      populatedGrupo = null
    }

    const memberIds = (populatedGrupo && populatedGrupo.members)
      ? (populatedGrupo.members || []).map(m => (m.user && (m.user._id || m.user))).filter(Boolean)
      : (grupo.members || []).map(m => m.user).filter(Boolean)

    if (memberIds.length > 0) {
      console.log('[grupos.controller] transferOwnership: ensuring group exists in usuarios.grupos for members, memberCount=', memberIds.length, 'memberIds=', memberIds)
      const updateResult = await Usuario.updateMany({ _id: { $in: memberIds } }, { $addToSet: { grupos: grupo._id } })
      console.log('[grupos.controller] transferOwnership: updateMany result=', updateResult && (updateResult.result || updateResult))
    }

    // If we have populated member user objects, try to locate the user object for newOwner and return it
    if (populatedGrupo && populatedGrupo.members) {
      const found = (populatedGrupo.members || []).find(m => String(m.user?._id || m.user) === String(newOwnerId))
      const userObj = found && found.user && typeof found.user === 'object' ? found.user : null
      if (userObj) {
        try {
          newOwnerForResponse = await Usuario.findById(userObj._id).select('-contraseniaUsuario').populate('grupos', '_id nombre')
          if (newOwnerForResponse) console.log('[grupos.controller] transferOwnership: found populated member and fetched fresh user _id=', newOwnerForResponse._id, 'gruposCount=', (newOwnerForResponse.grupos || []).length)
        } catch (e) {
          console.warn('[grupos.controller] transferOwnership: fetching user by populated member failed', e && e.message)
        }
      }
    }

    // Fallback: robust fetch for the new owner if not found yet
    if (!newOwnerForResponse) {
      try {
        let targetId = newOwnerId
        if (mongoose.Types.ObjectId.isValid(newOwnerId)) targetId = mongoose.Types.ObjectId(newOwnerId)
        newOwnerForResponse = await Usuario.findById(targetId).select('-contraseniaUsuario').populate('grupos', '_id nombre')
        if (!newOwnerForResponse) {
          newOwnerForResponse = await Usuario.findOne({ _id: String(newOwnerId) }).select('-contraseniaUsuario').populate('grupos', '_id nombre')
        }
        if (newOwnerForResponse) console.log('[grupos.controller] transferOwnership: fallback fetched newOwner _id=', newOwnerForResponse._id, 'gruposCount=', (newOwnerForResponse.grupos || []).length)
      } catch (e) {
        console.warn('[grupos.controller] transferOwnership: fallback fetch failed', e && e.message)
        newOwnerForResponse = null
      }
    }
  } catch (e) {
    console.error('[grupos.controller] transferOwnership: error while updating usuarios.grupos for members', e && e.message)
  }

  // return populated group for frontend convenience when possible
  let populated = null
  try {
    populated = await fetchGrupoWithOptionalPopulate(grupo._id)
  } catch (e) {
    populated = null
  }
  // Attempt to return updated user data for convenience so frontend can refresh local state
  // Prefer returning the updatedUser (with grupos populated) if available, otherwise fetch and populate
  // Prefer the freshly fetched updated user saved in res.locals (if available)
  // Ensure we always return at least an identifier for the new owner so the frontend
  // can perform any necessary follow-up (fetching full profile, updating auth state, etc.)
  // Try one last time to ensure we have a populated newOwner (with grupos)
  try {
    const Usuario = require('../models/usuarios.model')
    if (!newOwnerForResponse) {
      try {
        newOwnerForResponse = await Usuario.findById(newOwnerId).select('-contraseniaUsuario').populate('grupos', '_id nombre')
      } catch (e) {
        // ignore
      }
    }
  } catch (e) {
    // ignore
  }

  const minimalOwner = newOwnerForResponse || (newOwnerId ? { _id: String(newOwnerId) } : null)

  // Emit socket events to notify group members and the new owner
  try {
    const { getIo } = require('../lib/io')
    const io = getIo()
    if (io) {
      // Notify the group room that ownership changed
      io.to(`grupo_${grupo._id}`).emit('grupo:ownership_transferred', { groupId: grupo._id, newOwnerId: String(newOwnerId) })
      // Notify the new owner specifically (user room)
      io.to(`user_${String(newOwnerId)}`).emit('usuario:ownership_received', { groupId: grupo._id, newOwnerId: String(newOwnerId) })
      console.log('[grupos.controller] transferOwnership: emitted socket events for group and new owner', grupo._id, newOwnerId)
    }
  } catch (e) {
    console.warn('[grupos.controller] transferOwnership: socket emit failed', e && e.message)
  }

  return res.json({ ok: true, grupo: populated || grupo, newOwner: minimalOwner })
}

const GroupMessage = require('../models/groupmessages.model')

exports.getMessages = async (req, res) => {
  try {
    const messages = await GroupMessage.find({ groupId: req.params.id })
      .populate('sender', 'primernombreUsuario primerapellidoUsuario correoUsuario perfil')
      .populate({ path: 'replyTo', populate: { path: 'sender', select: 'primernombreUsuario primerapellidoUsuario perfil' } })
      .sort({ createdAt: 1 })
    res.json(messages)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}

exports.sendMessage = async (req, res) => {
  try {
    const { content, attachments: bodyAttachments, replyTo } = req.body

    // If no attachments were provided but the content contains URLs, convert them into
    // link-type attachments so the message is indexed under /enlaces and clients can
    // reconcile optimistic link previews.
    let attachments = Array.isArray(bodyAttachments) ? bodyAttachments : []
    try {
      if ((!attachments || attachments.length === 0) && content && typeof content === 'string') {
        const urlRegex = /((https?:\/\/|www\.)[\w\-._~:\/?#\[\]@!$&'()*+,;=%]+|\b[\w.-]+\.(com|net|org|io|gov|edu)\b)/gi
        const matches = content.match(urlRegex) || []
        const normalized = matches.map(u => u.startsWith('www.') ? 'http://' + u : u)
        if (normalized.length > 0) {
          attachments = normalized.map(u => ({ type: 'link', url: u, title: u }))
        }
      }
    } catch (e) {
      console.warn('[grupos.controller] failed to extract urls for attachments', e && e.message)
    }

    const message = new GroupMessage({
      groupId: req.params.id,
      sender: req.user._id,
      content,
      replyTo: replyTo || null,
      attachments: attachments || []
    })
    await message.save()
    // Populate sender and replyTo.sender so clients receive full quoted info
    await message.populate('sender', 'primernombreUsuario primerapellidoUsuario correoUsuario perfil')
    await message.populate({ path: 'replyTo', populate: { path: 'sender', select: 'primernombreUsuario primerapellidoUsuario perfil' } })
    // Emitir al socket
    const { getIo } = require('../lib/io')
    const io = getIo()
    console.log('Emitiendo groupMessage a group:', `group:${req.params.id}`, 'mensaje:', message.content)
    if (io) {
      // include clientTempId if provided by client so frontends can reconcile optimistic UI
      const emitted = message && typeof message.toObject === 'function' ? message.toObject() : message
      if (req.body && req.body.clientTempId) emitted.clientTempId = req.body.clientTempId
      io.to(`group:${req.params.id}`).emit('groupMessage', emitted)
    }
    res.status(201).json(message)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}

exports.getMultimedia = async (req, res) => {
  try {
    const messages = await GroupMessage.find({ groupId: req.params.id, 'attachments.type': 'image' }).populate('sender', 'primernombreUsuario primerapellidoUsuario perfil').sort({ createdAt: -1 })
    res.json(messages)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}

exports.getArchivos = async (req, res) => {
  try {
    const messages = await GroupMessage.find({ groupId: req.params.id, 'attachments.type': { $in: ['file', 'video', 'audio'] } }).populate('sender', 'primernombreUsuario primerapellidoUsuario perfil').sort({ createdAt: -1 })
    res.json(messages)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}

exports.getEnlaces = async (req, res) => {
  try {
    const messages = await GroupMessage.find({ groupId: req.params.id, 'attachments.type': 'link' }).populate('sender', 'primernombreUsuario primerapellidoUsuario perfil').sort({ createdAt: -1 })
    res.json(messages)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}

// Preview metadata for a link: server-side fetch + parse (OG tags + favicon)
exports.previewLink = async (req, res) => {
  try {
    const url = req.query && req.query.url ? String(req.query.url).trim() : null
    if (!url) return res.status(400).json({ error: 'url query param required' })
    const axios = require('axios')
    const cheerio = require('cheerio')

    // Normalize URL: add protocol if missing
    let target = url
    if (!/^https?:\/\//i.test(target)) target = 'http://' + target

    const resp = await axios.get(target, { timeout: 5000, headers: { 'User-Agent': 'DegaderBot/1.0 (+https://yourdomain.example)' } })
    const html = resp.data || ''
    const $ = cheerio.load(html)

    const ogTitle = $('meta[property="og:title"]').attr('content') || null
    const ogDesc = $('meta[property="og:description"]').attr('content') || $('meta[name="description"]').attr('content') || null
    const ogImage = $('meta[property="og:image"]').attr('content') || null
    let title = ogTitle || $('title').first().text() || null
    let description = ogDesc
    let image = ogImage

    // favicon: look for rel icons
    let favicon = null
    const icons = $('link[rel~="icon"]').toArray().map(el => $(el).attr('href')).filter(Boolean)
    if (icons.length > 0) favicon = icons[0]
    else {
      const apple = $('link[rel~="apple-touch-icon"]').attr('href')
      if (apple) favicon = apple
    }

    // Make favicon/image absolute if relative
    const makeAbsolute = (src) => {
      try {
        if (!src) return null
        if (/^https?:\/\//i.test(src)) return src
        // build absolute from target origin
        const u = new URL(target)
        if (src.startsWith('//')) return u.protocol + src
        if (src.startsWith('/')) return u.origin + src
        return u.origin + '/' + src
      } catch (e) { return src }
    }

    if (favicon) favicon = makeAbsolute(favicon)
    if (image) image = makeAbsolute(image)

    return res.json({ url: target, title, description, image, favicon })
  } catch (e) {
    console.error('previewLink error', e && e.message)
    return res.status(500).json({ error: 'Failed to fetch metadata' })
  }
}

exports.getDestacados = async (req, res) => {
  try {
    const user = await require('../models/usuarios.model').findById(req.user._id)
    const starredIds = user.starredMessages
    const messages = await GroupMessage.find({ _id: { $in: starredIds }, groupId: req.params.id }).populate('sender', 'primernombreUsuario primerapellidoUsuario perfil').sort({ createdAt: -1 })
    res.json(messages)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}

exports.getMessage = async (req, res) => {
  try {
    const message = await GroupMessage.findById(req.params.messageId)
      .populate('sender', 'primernombreUsuario primerapellidoUsuario correoUsuario perfil')
      .populate({ path: 'replyTo', populate: { path: 'sender', select: 'primernombreUsuario primerapellidoUsuario perfil' } })
    if (!message) return res.status(404).json({ error: 'Mensaje no encontrado' })
    res.json(message)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}

exports.toggleStar = async (req, res) => {
  try {
    const message = await GroupMessage.findById(req.params.messageId)
    if (!message || String(message.groupId) !== req.params.id) return res.status(404).json({ error: 'Mensaje no encontrado' })

    const user = await require('../models/usuarios.model').findById(req.user._id)
    const isStarred = user.starredMessages.includes(message._id)

    if (isStarred) {
      user.starredMessages = user.starredMessages.filter(id => String(id) !== String(message._id))
    } else {
      user.starredMessages.push(message._id)
    }

    await user.save()

    // No emitir socket global, ya que es privado
    res.json({ starred: !isStarred })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}

// Eliminar mensaje: sólo el autor o usuarios con permisos de gestión del grupo
exports.deleteMessage = async (req, res) => {
  try {
    const { id, messageId } = req.params
    const user = req.user
    if (!user) return res.status(401).json({ error: 'No autorizado' })
    const message = await GroupMessage.findById(messageId)
    if (!message || String(message.groupId) !== String(id)) return res.status(404).json({ error: 'Mensaje no encontrado' })

    // Si no es el autor, comprobar permisos en el grupo
    if (String(message.sender) !== String(user._id)) {
      const grupo = await Grupo.findById(id)
      if (!grupo) return res.status(404).json({ error: 'Grupo no encontrado' })
      // Reutilizar canManageGroup para permitir admins/moderadores/owner
      if (!canManageGroup(user, grupo)) return res.status(403).json({ error: 'Permisos insuficientes' })
    }

    // Use model-level deleteOne to be robust even if `message` is a plain object
    await GroupMessage.deleteOne({ _id: messageId })

    // Emitir evento socket para notificar eliminación
    try {
      const { getIo } = require('../lib/io')
      const io = getIo()
      if (io) {
        io.to(`group:${id}`).emit('messageDeleted', { messageId })
      }
    } catch (e) {
      console.warn('Socket emit failed for messageDeleted', e && e.message)
    }

    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}

// Reaccionar a un mensaje (agregar / quitar)
exports.reactMessage = async (req, res) => {
  try {
    const { id, messageId } = req.params
    const user = req.user
    if (!user) return res.status(401).json({ error: 'No autorizado' })
    const emoji = (req.body && req.body.emoji) || null
    if (!emoji) return res.status(400).json({ error: 'Emoji requerido' })

    const message = await GroupMessage.findById(messageId)
    if (!message || String(message.groupId) !== String(id)) return res.status(404).json({ error: 'Mensaje no encontrado' })

    // ensure reactions array
    message.reactions = message.reactions || []
    const idx = message.reactions.findIndex(r => r.emoji === emoji)
    if (idx === -1) {
      // add new reaction
      message.reactions.push({ emoji, users: [user._id], count: 1 })
    } else {
      // toggle: if user already reacted, remove; otherwise add
      const users = message.reactions[idx].users.map(u => String(u))
      if (users.includes(String(user._id))) {
        // remove user
        message.reactions[idx].users = message.reactions[idx].users.filter(u => String(u) !== String(user._id))
        message.reactions[idx].count = Math.max(0, (message.reactions[idx].count || users.length) - 1)
        if (message.reactions[idx].count === 0) {
          message.reactions.splice(idx, 1)
        }
      } else {
        message.reactions[idx].users.push(user._id)
        message.reactions[idx].count = (message.reactions[idx].count || 0) + 1
      }
    }

    await message.save()
    // populate sender and reactions.users (for frontend tooltip)
    try {
      await message.populate('sender', 'primernombreUsuario primerapellidoUsuario correoUsuario perfil')
      await message.populate({ path: 'reactions.users', model: 'usuarios', select: 'primernombreUsuario primerapellidoUsuario perfil' })
    } catch (e) {
      // ignore populate errors, still return message
    }

    // Emit socket event to group room, include full message for consistency
    try {
      const { getIo } = require('../lib/io')
      const io = getIo()
      if (io) {
        io.to(`group:${id}`).emit('messageReacted', { messageId: message._id, emoji, userId: String(user._id), message })
      }
    } catch (e) {
      console.warn('Socket emit failed for messageReacted', e && e.message)
    }

    res.json({ ok: true, message })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
}
