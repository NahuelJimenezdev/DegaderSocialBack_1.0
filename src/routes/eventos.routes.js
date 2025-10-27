const express = require('express');

const router = express.Router();
const eventosController = require('../controllers/eventos.controller');
const { verifyToken, optionalAuth } = require('../middlewares/auth');

router.post('/', verifyToken, eventosController.createEvento);
router.get('/', eventosController.listEventos);
router.get('/:id', eventosController.getEvento);
router.put('/:id', verifyToken, eventosController.updateEvento);
router.delete('/:id', verifyToken, eventosController.deleteEvento);
router.post('/:id/register', optionalAuth, eventosController.register);

module.exports = router;
