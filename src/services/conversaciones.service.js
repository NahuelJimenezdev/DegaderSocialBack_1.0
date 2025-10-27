const Conversacion = require('../models/conversaciones.model')
const Mensaje = require('../models/mensajes.model')
const { emitirNotificacion, emitirMensaje } = require('../sockets/index')
const Usuario = require('../models/usuarios.model')
const Notificacion = require('../models/notificaciones.model')

async function listConversationsForUser(userId) {
  // Devolver conversaciones donde participa el usuario, ordenadas por updatedAt
  return Conversacion.find({ miembros: userId })
    .populate('miembros', 'primernombreUsuario segundonombreUsuario primerapellidoUsuario segundoapellidoUsuario perfil')
    .populate({ path: 'ultimoMensaje', populate: { path: 'de', select: 'primernombreUsuario segundonombreUsuario primerapellidoUsuario segundoapellidoUsuario perfil' } })
    .sort({ updatedAt: -1 })
    .lean()
}

async function getConversationById(id) {
  const conv = await Conversacion.findById(id)
    .populate('miembros', 'primernombreUsuario segundonombreUsuario primerapellidoUsuario segundoapellidoUsuario perfil correoUsuario')
    .lean()
  if (!conv) return null
  const mensajes = await Mensaje.find({ conversacion: conv._id }).sort({ createdAt: 1 }).lean()
  return { ...conv, mensajes }
}

async function createMessage({ conversacionId, fromUserId, toUserId, cuerpo }) {
  // Crear mensaje
  console.log(`🔨 conversaciones.service.createMessage called: conv=${conversacionId} from=${fromUserId} to=${toUserId} text=${String(cuerpo).slice(0, 80)}`)
  const msg = await Mensaje.create({ conversacion: conversacionId, de: fromUserId, para: toUserId, cuerpo })
  console.log(`🗄️ Mensaje creado en DB id=${msg._id}`)

  // Actualizar referencia ultimoMensaje y updatedAt de conversacion
  await Conversacion.findByIdAndUpdate(conversacionId, { $set: { ultimoMensaje: msg._id, updatedAt: new Date() } })

  // Intentar notificar al usuario destino por socket
  try {
    if (toUserId) {
      const payload = {
        _id: msg._id,
        conversationId: conversacionId,
        from: fromUserId,
        text: cuerpo,
        createdAt: msg.createdAt
      }
      // Reutilizamos emitirNotificacion para enviar el payload al room del usuario
      // Añadir datos del remitente para que el cliente muestre correctamente el nombre/avatar
      try {
        const remitente = await Usuario.findById(fromUserId).lean()
        if (remitente) {
          payload.fromName = [
            remitente.primernombreUsuario,
            remitente.segundonombreUsuario,
            remitente.primerapellidoUsuario,
            remitente.segundoapellidoUsuario
          ].filter(Boolean).join(' ')
          payload.avatar = remitente.perfil?.perfilUsuario || null
        }
      } catch (e) {
        // ignore
      }

      // Crear y guardar una notificación en DB para que el cliente pueda marcarla como leída
      try {
        const notData = {
          usuario: toUserId,
          tipo: 'mensaje',
          mensaje: typeof cuerpo === 'string' && cuerpo.length > 140 ? cuerpo.slice(0, 140) + '...' : cuerpo,
          datos: {
            conversationId: conversacionId,
            from: fromUserId,
            fromName: payload.fromName || null,
            avatar: payload.avatar || null,
            messageId: payload._id
          }
        }
        const notificacion = await Notificacion.create(notData)
        console.log(`🛎️ Notificación creada en DB id=${notificacion._id} para usuario=${toUserId}`)

        // Emitir la notificación real (con su _id) y el evento de mensaje
        console.log(`📡 Emitiendo notificación y message al usuario destino: ${toUserId}`)
        emitirNotificacion(toUserId, notificacion)
        emitirMensaje(toUserId, payload)
        console.log(`✅ Emisión realizada para to=${toUserId} notificacionId=${notificacion._id} payloadMsgId=${payload._id}`)
      } catch (e) {
        console.warn('No se pudo crear o emitir notificación en DB', e)
        // En fallback, emitir el payload original
        emitirNotificacion(toUserId, payload)
        emitirMensaje(toUserId, payload)
      }
    }
  } catch (e) {
    console.warn('No se pudo emitir notificación de mensaje por socket', e)
  }

  return msg
}

module.exports = { listConversationsForUser, getConversationById, createMessage }
// Buscar o crear conversación DM entre dos usuarios
module.exports.findOrCreateDM = async function (userAId, userBId) {
  if (!userAId || !userBId) return null
  const a = String(userAId)
  const b = String(userBId)
  const [x, y] = [a, b].sort()
  const hashPar = `${x}__${y}`

  // Intentar encontrar
  let conv = await Conversacion.findOne({ hashPar }).lean()
  if (conv) return conv

  // Si no existe, crear
  const created = await Conversacion.create({ tipo: 'dm', miembros: [userAId, userBId], hashPar })
  // Poblar miembros básicos
  conv = await Conversacion.findById(created._id).populate('miembros', 'primernombreUsuario apellidousuario avatar').lean()
  return conv
}
