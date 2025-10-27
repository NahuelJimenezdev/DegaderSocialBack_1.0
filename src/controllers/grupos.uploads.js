const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Grupo = require('../models/grupos.model');

// Storage para avatars de grupos
const groupStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dest = path.join(__dirname, '..', '..', 'uploads', 'grupos');
    try {
      // Asegurar que la carpeta existe (multer no crea directorios automáticamente)
      if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    } catch (e) {
      console.error('Error asegurando carpeta de uploads/grupos:', e && e.message)
      return cb(e)
    }
    cb(null, dest);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, `${req.params.id}${ext}`);
  }
});

const uploadGroup = multer({ storage: groupStorage });

exports.uploadGroupAvatar = async (req, res) => {
  try {
    if (!req.file) {
      console.error('uploadGroupAvatar: no req.file present for groupId=', req.params.id)
      return res.status(400).json({ message: 'No se recibió archivo' })
    }

    const url = `/uploads/grupos/${req.file.filename}`
    // verificar permisos: sólo owner o user con permisos
    const grupo = await Grupo.findById(req.params.id)
    if (!grupo) {
      console.error('uploadGroupAvatar: grupo no encontrado id=', req.params.id)
      return res.status(404).json({ message: 'Grupo no encontrado' })
    }
    // req.user puede venir del middleware verifyToken
    const user = req.user
    const isOwner = grupo.members && grupo.members.some(m => String(m.user) === String(user && user._id) && (m.role === 'owner' || m.role === 'admin'))
    if (!user || !isOwner) {
      console.error('uploadGroupAvatar: permisos insuficientes for user=', user && user._id, 'group=', req.params.id)
      return res.status(403).json({ message: 'Permisos insuficientes' })
    }

    // asignar la ruta y persistir
    grupo.imagePerfilGroup = url
    await grupo.save()
    res.json({ image: url })
  } catch (e) {
    console.error('Error subiendo avatar de grupo:', e && e.message, e && e.stack)
    // devolver un JSON con mensaje claro para el cliente
    res.status(500).json({ message: 'Error interno al subir avatar', error: e && (e.message || String(e)) })
  }
}

exports.deleteGroupAvatar = async (req, res) => {
  try {
    const grupo = await Grupo.findById(req.params.id);
    if (!grupo) return res.status(404).json({ message: 'Grupo no encontrado' });
    const user = req.user;
    const isOwner = grupo.members && grupo.members.some(m => String(m.user) === String(user && user._id) && (m.role === 'owner' || m.role === 'admin'))
    if (!user || !isOwner) return res.status(403).json({ message: 'Permisos insuficientes' });

    const imgUrl = grupo.imagePerfilGroup;
    if (imgUrl && imgUrl.startsWith('/uploads/grupos/')) {
      // imgUrl starts with /uploads/grupos/<file>, build absolute path
      const relative = imgUrl.replace(/^\//, '') // remove leading /
      const filePath = path.join(__dirname, '..', '..', relative);
      fs.unlink(filePath, (err) => {
        if (err && err.code !== 'ENOENT') console.error('Error borrando imagen de grupo:', err)
      });
    }

    grupo.imagePerfilGroup = '';
    await grupo.save();
    res.json({ image: null });
  } catch (e) {
    console.error('Error borrando avatar de grupo:', e && e.message);
    res.status(500).json({ message: e.message });
  }
}

exports.uploadGroupMulter = uploadGroup.single('avatar');
