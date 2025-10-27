// services/users.service.js
const argon2 = require('argon2');
const Usuario = require('../models/usuarios.model');

// Crear usuario
exports.create = async (payload) => {
  // Hashear contraseña
  if (payload.contraseniaUsuario) {
    payload.contraseniaUsuario = await argon2.hash(payload.contraseniaUsuario);
  }

  const doc = await Usuario.create(payload);
  return doc.toJSON();
};

// Obtener usuario por ID
exports.getById = async (id) => Usuario.findById(id);

// Search users by filters with pagination (returns full documents - controller maps to minimal shape)
// options: { limit, skip, sort }
exports.search = async (filters = {}, limit = 50, skip = 0, sort = { primernombreUsuario: 1 }) => {
  return Usuario.find(filters).sort(sort).skip(parseInt(skip, 10) || 0).limit(parseInt(limit, 10) || 50).lean();
};

// Actualizar perfil con filtro de campos válidos
exports.updateProfile = async (id, payload) => {
  console.log('Actualizando usuario:', id, 'con payload:', JSON.stringify(payload, null, 2));

  const fields = [
    'primernombreUsuario', 'segundonombreUsuario',
    'primerapellidoUsuario', 'segundoapellidoUsuario',
    'fechaNacimientoUsuario', 'correoUsuario',
    'contacto.celular', 'contacto.paisCode', 'contacto.subdivision',
    'contacto.ciudad', 'contacto.direccion',
    'perfil.perfilUsuario', 'perfil.bannerUrl', 'perfil.biografia',
    'ministerio.pastor', 'ministerio.iglesiaNombre', 'ministerio.denominacion',
    'ministerio.direccionMinisterio', 'ministerio.rolMinisterio',
    'privacidad.ocultarTelefono', 'privacidad.ocultarCorreo',
    'privacidad.ocultarFechaNacimiento', 'privacidad.ocultarMinisterio'
  ];

  const setObj = {};

  // Procesar campos normales y anidados y construir objeto $set con dotted paths
  for (const path of fields) {
    const [root, sub] = path.split('.');
    if (sub) {
      // Campo anidado
      if (payload?.[root]?.[sub] !== undefined) {
        setObj[`${root}.${sub}`] = payload[root][sub];
      }
    } else {
      // Campo directo
      if (payload?.[root] !== undefined) {
        setObj[root] = payload[root];
      }
    }
  }

  console.log('Set object for $set:', JSON.stringify(setObj, null, 2));

  const updatedUser = await Usuario.findByIdAndUpdate(id, { $set: setObj }, { new: true });
  console.log('Usuario actualizado:', updatedUser?.primernombreUsuario);

  return updatedUser;
};
