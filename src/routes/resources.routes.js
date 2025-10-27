const express = require('express');
const router = express.Router();
const resourcesController = require('../controllers/resources.controller');
const { verifyToken } = require('../middlewares/auth');

router.post('/', verifyToken, resourcesController.createResource);
router.get('/', resourcesController.listResources);
router.get('/:id', resourcesController.getResource);

module.exports = router;
