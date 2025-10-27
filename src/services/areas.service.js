const Area = require('../models/areas.model');

exports.create = async (data, user) => {
  // Solo usuarios con rol institucional pueden crear Areas
  const allowed = ['Director Nacional', 'admin', 'Founder'];
  if (!user || !allowed.includes(user.rolUsuario)) throw new Error('Permisos insuficientes para crear área');
  const a = await Area.create(data);
  return a;
}

exports.list = async () => {
  return Area.find().sort({ nombre: 1 });
}

exports.getById = async (id) => {
  return Area.findById(id);
}

exports.update = async (id, data, user) => {
  const allowed = ['Director Nacional', 'admin', 'Founder'];
  if (!user || !allowed.includes(user.rolUsuario)) throw new Error('Permisos insuficientes para actualizar área');
  return Area.findByIdAndUpdate(id, data, { new: true });
}

exports.remove = async (id, user) => {
  const allowed = ['Director Nacional', 'admin', 'Founder'];
  if (!user || !allowed.includes(user.rolUsuario)) throw new Error('Permisos insuficientes para eliminar área');
  return Area.findByIdAndDelete(id);
}
