// middlewares/auth.js
const jwt = require('jsonwebtoken');
const Usuario = require('../models/usuarios.model');

const JWT_SECRET = process.env.JWT_SECRET || 'tu_clave_secreta_super_segura';

// Generar token
exports.generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      email: user.correoUsuario,
      role: user.rolUsuario
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Middleware de verificación
exports.verifyToken = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ message: 'Token requerido' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    // Poblar 'amigos' para que req.user contenga lista de amigos (útil en front)
    const user = await Usuario.findById(decoded.id).populate('amigos', 'primernombreUsuario primerapellidoUsuario correoUsuario perfil');

    if (!user) {
      return res.status(401).json({ message: 'Usuario no válido' });
    }

    req.user = user;
    req.userId = user._id;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token inválido' });
  }
};

// Middleware opcional (no requiere token)
exports.optionalAuth = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (token) {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await Usuario.findById(decoded.id);
      if (user) {
        req.user = user;
        req.userId = user._id;
      }
    }
    next();
  } catch (error) {
    // Continúa sin usuario autenticado
    next();
  }
};