const express = require('express');
const router = express.Router();
const mailsController = require('../controllers/internalmails.controller');
const { verifyToken } = require('../middlewares/auth');

router.post('/send', verifyToken, mailsController.sendMail);
router.get('/', verifyToken, mailsController.listMails);

module.exports = router;
