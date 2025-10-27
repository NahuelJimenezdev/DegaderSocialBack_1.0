// Eliminar avatar
exports.deleteAvatar = async (req, res) => {
  try {
    const user = await Usuario.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Usuario no encontrado' });
    const avatarUrl = user.perfil?.perfilUsuario;
    if (avatarUrl && avatarUrl.startsWith('/uploads/avatars/')) {
      const filePath = path.join(__dirname, '..', avatarUrl);
      fs.unlink(filePath, (err) => {
        if (err && err.code !== 'ENOENT') {
          console.error('Error borrando avatar:', err);
        }
      });
    }
    user.perfil.perfilUsuario = '';
    await user.save();
    res.json({ avatar: null });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// Eliminar banner
exports.deleteBanner = async (req, res) => {
  try {
    const user = await Usuario.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Usuario no encontrado' });
    const bannerUrl = user.perfil?.bannerUrl;
    if (bannerUrl && bannerUrl.startsWith('/uploads/banners/')) {
      const filePath = path.join(__dirname, '..', bannerUrl);
      fs.unlink(filePath, (err) => {
        if (err && err.code !== 'ENOENT') {
          console.error('Error borrando banner:', err);
        }
      });
    }
    user.perfil.bannerUrl = '';
    await user.save();
    res.json({ banner: null });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Usuario = require('../models/usuarios.model');

// Configuración de multer para avatar
const avatarStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, '..', '..', 'uploads', 'avatars'));
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `${req.params.id}${ext}`);
  }
});
const uploadAvatar = multer({ storage: avatarStorage });

// Configuración de multer para banner
const bannerStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, '..', '..', 'uploads', 'banners'));
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `${req.params.id}${ext}`);
  }
});
const uploadBanner = multer({ storage: bannerStorage });

// Controlador para subir avatar
exports.uploadAvatar = async (req, res) => {
  try {
    console.log('[uploadAvatar] req.file:', req.file);
    if (!req.file) return res.status(400).json({ message: 'No se recibió archivo' });
    const url = `/uploads/avatars/${req.file.filename}`;
    await Usuario.findByIdAndUpdate(req.params.id, { 'perfil.perfilUsuario': url });
    res.json({ avatar: url });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// Controlador para subir banner
exports.uploadBanner = async (req, res) => {
  try {
    console.log('[uploadBanner] req.file:', req.file);
    if (!req.file) return res.status(400).json({ message: 'No se recibió archivo' });
    const url = `/uploads/banners/${req.file.filename}`;
    await Usuario.findByIdAndUpdate(req.params.id, { 'perfil.bannerUrl': url });
    res.json({ banner: url });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

exports.uploadAvatarMulter = uploadAvatar.single('avatar');
exports.uploadBannerMulter = uploadBanner.single('banner');
