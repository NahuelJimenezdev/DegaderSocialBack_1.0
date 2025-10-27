// routes/auth.routes.js
const { Router } = require('express');
const authCtrl = require('../controllers/auth.controller');
const { verifyToken } = require('../middlewares/auth');
const { requireRole } = require('../middlewares/rbac');

const r = Router();

r.post('/login', authCtrl.login);
r.get('/me', verifyToken, authCtrl.me);
// Provisionamiento de cuentas institucionales (solo admins)
r.post('/provision', verifyToken, requireRole(['admin', 'Founder']), authCtrl.provision);

module.exports = r;