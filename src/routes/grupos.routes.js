const { Router } = require('express')
const controller = require('../controllers/grupos.controller')
const { verifyToken } = require('../middlewares/auth')
const GroupMessage = require('../models/groupmessages.model')
const Evento = require('../models/eventos.model')
const multer = require('multer')
const path = require('path')

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads/group_attachments'))
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname))
  }
})
// Limits: max file size per file and file type whitelist
const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20 MB
const MAX_FILES = 20 // maximum files per upload (keep reasonable)
const allowedMime = [
  'image/',
  'video/',
  'audio/',
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]

const fileFilter = (req, file, cb) => {
  try {
    const mimetype = file.mimetype
    // allow if startsWith one of allowedMime entries
    const ok = allowedMime.some(a => mimetype.startsWith(a))
    if (ok) return cb(null, true)
    const err = new Error('Tipo de archivo no permitido')
    err.code = 'LIMIT_FILE_TYPE'
    return cb(err)
  } catch (e) {
    return cb(e)
  }
}

const upload = multer({ storage, limits: { fileSize: MAX_FILE_SIZE }, fileFilter })

const router = Router()

router.get('/', controller.list)
router.post('/', verifyToken, controller.create)
router.get('/:id', controller.get)
router.put('/:id', verifyToken, controller.update)

const uploads = require('../controllers/grupos.uploads')
// Subir/Eliminar avatar de grupo
router.post('/:id/avatar', verifyToken, uploads.uploadGroupMulter, uploads.uploadGroupAvatar)
router.delete('/:id/avatar', verifyToken, uploads.deleteGroupAvatar)

// Solicitar unirse requiere auth
router.post('/:id/join', verifyToken, controller.requestJoin)
// Aprobar/rechazar: require auth
router.post('/:id/join/:requestId/approve', verifyToken, controller.approveJoin)
router.post('/:id/join/:requestId/reject', verifyToken, controller.rejectJoin)

// Salir del grupo (miembro)
router.post('/:id/leave', verifyToken, controller.leave)

// Eliminar grupo (soft delete)  requiere permisos
router.delete('/:id', verifyToken, controller.deleteGroup)

// Transferir propiedad
router.post('/:id/transfer', verifyToken, controller.transferOwnership)

// Mensajes del grupo
router.get('/:id/messages', verifyToken, controller.getMessages)
// Obtener un mensaje por id
router.get('/:id/messages/:messageId', verifyToken, controller.getMessage)

// Enviar mensaje al grupo
router.post('/:id/messages', verifyToken, controller.sendMessage)

// Subir archivos y enviar mensaje (wrap multer to surface errors)
router.post('/:id/messages/upload', verifyToken, (req, res) => {
  upload.array('attachments', MAX_FILES)(req, res, async (err) => {
    if (err) {
      console.error('Multer error on upload:', err)
      if (err.code === 'LIMIT_FILE_TYPE') return res.status(400).json({ error: 'Tipo de archivo no permitido' })
      if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Archivo demasiado grande' })
      if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') return res.status(400).json({ error: `Demasiados archivos. Máximo permitido: ${MAX_FILES}` })
      return res.status(500).json({ error: err.message || 'Error al subir archivos' })
    }

    try {
      console.log('Upload handler req.files:', Array.isArray(req.files) ? req.files.map(f => ({ name: f.originalname, mimetype: f.mimetype, size: f.size })) : 'no files')
      console.log('Upload handler req.body:', req.body)
      const { content, replyTo } = req.body
      const attachments = (req.files || []).map(file => {
        const type = file.mimetype.startsWith('image/') ? 'image' : file.mimetype.startsWith('video/') ? 'video' : file.mimetype.startsWith('audio/') ? 'audio' : 'file'
        return {
          type,
          url: `/uploads/group_attachments/${file.filename}`,
          name: file.originalname
        }
      })
      const message = new GroupMessage({
        groupId: req.params.id,
        sender: req.user._id,
        content,
        replyTo: replyTo || null,
        attachments
      })
      await message.save()
      // Populate sender and replyTo for client convenience
      await message.populate('sender', 'primernombreUsuario primerapellidoUsuario correoUsuario perfil')
      await message.populate({ path: 'replyTo', populate: { path: 'sender', select: 'primernombreUsuario primerapellidoUsuario perfil' } })
      // Emitir al socket
      const { getIo } = require('../lib/io')
      const io = getIo()
      console.log('Emitiendo uploadMessage a group:', `group:${req.params.id}`, 'mensaje:', message.content)
      if (io) {
        // include clientTempId if provided by the client so frontends can reconcile optimistic UI
        const emitted = message && typeof message.toObject === 'function' ? message.toObject() : message
        if (req.body && req.body.clientTempId) emitted.clientTempId = req.body.clientTempId
        io.to(`group:${req.params.id}`).emit('groupMessage', emitted)
      }
      res.status(201).json(message)
    } catch (e) {
      console.error('Error handling upload route:', e)
      res.status(500).json({ error: e.message })
    }
  })
})

// Multimedia (imágenes)
router.get('/:id/multimedia', verifyToken, controller.getMultimedia)

// Archivos
router.get('/:id/archivos', verifyToken, controller.getArchivos)

// Enlaces
router.get('/:id/enlaces', verifyToken, controller.getEnlaces)
// Preview metadata for a link (server-side fetch to avoid CORS and improve privacy)
router.get('/:id/enlaces/preview', verifyToken, controller.previewLink)

// Eventos
router.get('/:id/eventos', verifyToken, async (req, res) => {
  try {
    const eventos = await Evento.find({ groupId: req.params.id }).sort({ date: 1 })
    res.json(eventos)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// Mensajes destacados
router.get('/:id/destacados', verifyToken, controller.getDestacados)

// Toggle star
router.put('/:id/messages/:messageId/star', verifyToken, controller.toggleStar)

// Eliminar mensaje (autor o quien pueda gestionar el grupo)
router.delete('/:id/messages/:messageId', verifyToken, controller.deleteMessage)

// Reaccionar a un mensaje (agregar / quitar)
router.post('/:id/messages/:messageId/reactions', verifyToken, controller.reactMessage)

module.exports = router