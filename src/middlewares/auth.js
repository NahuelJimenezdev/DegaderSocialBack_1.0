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
    console.log('🔐 verifyToken - Headers:', req.headers.authorization ? 'Token presente' : 'NO TOKEN');
    console.log('🔐 verifyToken - Content-Type:', req.headers['content-type']);
    const token = req.headers.authorization?.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      console.log('❌ verifyToken - Token no encontrado');
      return res.status(401).json({ message: 'Token requerido' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    console.log('✅ verifyToken - Token decodificado, userId:', decoded.id);
    // Poblar 'amigos' para que req.user contenga lista de amigos (útil en front)
    const user = await Usuario.findById(decoded.id).populate('amigos', 'primernombreUsuario primerapellidoUsuario correoUsuario perfil');

    if (!user) {
      console.log('❌ verifyToken - Usuario no encontrado en DB');
      return res.status(401).json({ message: 'Usuario no válido' });
    }

    console.log('✅ verifyToken - Usuario autenticado:', user._id);
    req.user = user;
    req.userId = user._id;
    next();
  } catch (error) {
    console.log('❌ verifyToken - Error:', error.message);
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