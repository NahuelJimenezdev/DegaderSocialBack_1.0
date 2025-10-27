const express = require('express');
const router = express.Router();
const { searchAll } = require('../controllers/search.controller');
const { verifyToken } = require('../middlewares/auth');

// Endpoint de búsqueda global (usuarios, grupos, iglesias)
router.get('/', verifyToken, searchAll);

module.exports = router;
