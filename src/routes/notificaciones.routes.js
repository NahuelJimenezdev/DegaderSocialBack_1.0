const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middlewares/auth');
const ctrl = require('../controllers/notificaciones.controller');

router.get('/', verifyToken, ctrl.listar);
router.post('/', verifyToken, ctrl.crear); // solo para uso interno/sistema
router.patch('/:id/leido', verifyToken, ctrl.marcarLeido);
router.delete('/:id', verifyToken, ctrl.eliminar);

module.exports = router;
