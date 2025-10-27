const Resource = require('../models/resources.model');

exports.create = async (data, user) => {
  const allowed = ['Director Nacional', 'admin', 'Founder'];
  if (!user || !allowed.includes(user.rolUsuario)) throw new Error('Permisos insuficientes para crear recursos');
  return Resource.create(data);
}

exports.list = async (query = {}) => {
  const q = {};
  if (query.target) q.target = query.target;
  if (query.targetId) q.targetId = query.targetId;
  return Resource.find(q).sort({ createdAt: -1 });
}

exports.getById = async (id) => Resource.findById(id);
