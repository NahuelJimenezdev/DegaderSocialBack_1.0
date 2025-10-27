const express = require('express');
const router = express.Router();
const gfController = require('../controllers/groupfolders.controller');
const { verifyToken } = require('../middlewares/auth');

router.post('/', verifyToken, gfController.createFolder);
router.get('/', gfController.listFolders);
router.get('/:id', gfController.getFolder);
router.post('/:id/files', verifyToken, gfController.addFile);

module.exports = router;
