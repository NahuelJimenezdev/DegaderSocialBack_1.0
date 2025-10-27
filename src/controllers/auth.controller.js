// controllers/auth.controller.js
const argon2 = require('argon2');
const { generateToken } = require('../middlewares/auth');
const Usuario = require('../models/usuarios.model');
const { parseInstitutionalEmail } = require('../lib/institutional');
const Area = require('../models/areas.model');

// Login
exports.login = async (req, res) => {
  try {
    const { correoUsuario, contraseniaUsuario } = req.body;

    if (!correoUsuario || !contraseniaUsuario) {
      return res.status(400).json({ message: 'Email y contraseña requeridos' });
    }

    // Buscar usuario
    const user = await Usuario.findOne({ correoUsuario: correoUsuario.toLowerCase() });
    if (!user) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    // Verificar contraseña
    const validPassword = await argon2.verify(user.contraseniaUsuario, contraseniaUsuario);
    if (!validPassword) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    // Actualizar última conexión
    await Usuario.findByIdAndUpdate(user._id, { ultimaConexion: new Date() });

    // Generar token
    const token = generateToken(user);

    res.json({
      token,
      user: {
        id: user._id,
        email: user.correoUsuario,
        nombre: user.primernombreUsuario,
        apellido: user.primerapellidoUsuario,
        role: user.rolUsuario,
        avatar: user.perfil?.perfilUsuario || null,
        perfil: user.perfil || null,
        amigos: user.amigos || []
      }
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// Verificar token (para frontend)
exports.me = async (req, res) => {
  try {
    const user = req.user; // Viene del middleware

    res.json({
      id: user._id,
      email: user.correoUsuario,
      nombre: user.primernombreUsuario,
      apellido: user.primerapellidoUsuario,
      role: user.rolUsuario,
      fechaRegistro: user.fechaRegistro,
      ultimaConexion: user.ultimaConexion,
      avatar: user.perfil?.perfilUsuario || null,
      perfil: user.perfil || null,
      amigos: user.amigos || []
    });
  } catch (error) {
    res.status(500).json({ message: 'Error obteniendo datos del usuario' });
  }
};

// Provisionar cuenta institucional (solo admins)
exports.provision = async (req, res) => {
  try {
    const { email, primernombreUsuario, primerapellidoUsuario, initialRole } = req.body;
    if (!email || !primernombreUsuario || !primerapellidoUsuario) return res.status(400).json({ message: 'Faltan datos' });

    // Validar formato institucional
    const parsed = parseInstitutionalEmail(email);
    if (!parsed) return res.status(400).json({ message: 'Email institucional inválido. Formato: nombre.apellido@area.nivel.dominio' });

    // Buscar o crear area
    let area = await Area.findOne({ nombre: parsed.area, pais: parsed.domain.includes('arg') ? 'AR' : undefined });
    if (!area) {
      area = await Area.create({ nombre: parsed.area, codigo: parsed.area.toUpperCase(), nivel: parsed.nivel, pais: parsed.domain });
    }

    // Crear usuario con contraseña temporal
    const tempPass = Math.random().toString(36).slice(-8) + 'A1!';
    const hash = await argon2.hash(tempPass);

    const existing = await Usuario.findOne({ correoUsuario: email.toLowerCase() });
    if (existing) return res.status(409).json({ message: 'Usuario ya existe' });

    const user = await Usuario.create({
      primernombreUsuario,
      primerapellidoUsuario,
      correoUsuario: email.toLowerCase(),
      contraseniaUsuario: hash,
      fechaNacimientoUsuario: new Date('1970-01-01'),
      rolUsuario: initialRole || 'Miembro',
      estructuraOrganizacional: { nivelJerarquico: parsed.nivel, areaResponsabilidad: { pais: parsed.domain } }
    });

    // No enviamos password real por API; devolvemos info mínima y password temporal en dev
    res.status(201).json({ id: user._id, email: user.correoUsuario, tempPassword: tempPass });
  } catch (error) {
    console.error('Error en provision:', error);
    res.status(500).json({ message: 'Error interno al provisionar' });
  }
}