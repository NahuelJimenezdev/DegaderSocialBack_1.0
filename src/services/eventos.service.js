const Evento = require('../models/eventos.model');

exports.create = async (data) => {
  return Evento.create(data);
}

exports.list = async (query = {}) => {
  const q = {};
  if (query.target) q.target = query.target;
  if (query.targetId) q.targetId = query.targetId;
  return Evento.find(q).sort({ startAt: 1 });
}

exports.getById = async (id) => Evento.findById(id);

exports.update = async (id, data) => Evento.findByIdAndUpdate(id, data, { new: true });

exports.remove = async (id) => Evento.findByIdAndDelete(id);

exports.register = async (id, userId) => {
  return Evento.findByIdAndUpdate(id, { $addToSet: { asistentes: userId } }, { new: true });
}
