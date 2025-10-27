const express = require('express');

const router = express.Router();
const areasController = require('../controllers/areas.controller');
const { verifyToken } = require('../middlewares/auth');

router.post('/', verifyToken, areasController.createArea);
router.get('/', areasController.listAreas);
router.get('/:id', areasController.getArea);
router.put('/:id', verifyToken, areasController.updateArea);
router.delete('/:id', verifyToken, areasController.deleteArea);

module.exports = router;
