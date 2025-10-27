const express = require('express');
const router = express.Router();

const { verifyToken } = require('../middlewares/auth');
const { solicitarAmistad, aceptarAmistad, rechazarAmistad, cancelarAmistad, estadoAmistad, listarAmigos } = require('../controllers/amistades.controller');
// Listar amigos y sugerencias
router.get('/', verifyToken, listarAmigos);


router.post('/solicitar', verifyToken, solicitarAmistad);
router.post('/aceptar', verifyToken, aceptarAmistad);
router.post('/rechazar', verifyToken, rechazarAmistad);
router.post('/cancelar', verifyToken, cancelarAmistad);
router.get('/estado/:id', verifyToken, estadoAmistad);

module.exports = router;
