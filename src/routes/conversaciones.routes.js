const { Router } = require('express')
const router = Router()
const convController = require('../controllers/conversaciones.controller')
const { verifyToken } = require('../middlewares/auth')

// Listar conversaciones del usuario autenticado
router.get('/', verifyToken, convController.list)

// Obtener una conversacion completa
router.get('/:id', verifyToken, convController.get)

// Buscar o crear DM con otro usuario
router.post('/with/:otherId', verifyToken, convController.findOrCreateDM)

// Crear mensaje en conversacion
router.post('/:id/mensajes', verifyToken, convController.createMessage)

module.exports = router
