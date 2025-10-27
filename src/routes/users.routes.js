const { Router } = require('express');
const ctrl = require('../controllers/users.controller');
const uploads = require('../controllers/users.uploads');
const { verifyToken, optionalAuth } = require('../middlewares/auth');

const r = Router();
r.post('/', ctrl.createUser); // Registro público
r.get('/', verifyToken, ctrl.list); // List users by filters (iglesia, pais, nivel, q)
r.get('/:id', optionalAuth, ctrl.getProfile); // Perfil público/privado
r.patch('/:id', verifyToken, ctrl.updateProfile); // Solo usuario autenticado
// Subida de avatar y banner
r.post('/:id/avatar', verifyToken, uploads.uploadAvatarMulter, uploads.uploadAvatar);
r.post('/:id/banner', verifyToken, uploads.uploadBannerMulter, uploads.uploadBanner);
// Eliminación de avatar y banner
r.delete('/:id/avatar', verifyToken, uploads.deleteAvatar);
r.delete('/:id/banner', verifyToken, uploads.deleteBanner);
module.exports = r;
