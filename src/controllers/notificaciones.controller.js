const Notificacion = require('../models/notificaciones.model');

// Listar notificaciones paginadas y filtradas
exports.listar = async (req, res) => {
  try {
    const usuarioId = req.user._id;
    const { page = 1, limit = 10, leido } = req.query;
    const filtro = { usuario: usuarioId };
    if (leido !== undefined) filtro.leido = leido === 'true';
    const notificaciones = await Notificacion.find(filtro)
      .sort({ fecha: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));
    const total = await Notificacion.countDocuments(filtro);
    res.json({ notificaciones, total });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

// Crear notificación (usado por el sistema)
exports.crear = async (req, res) => {
  try {
    const { usuario, tipo, mensaje, datos } = req.body;
    const notificacion = await Notificacion.create({ usuario, tipo, mensaje, datos });
    res.status(201).json(notificacion);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

// Marcar como leída
exports.marcarLeido = async (req, res) => {
  try {
    const usuarioId = req.user && req.user._id
    console.log(`➡️ marcarLeido called: notificacionId=${req.params.id} usuarioId=${usuarioId}`)
    const notificacion = await Notificacion.findOneAndUpdate(
      { _id: req.params.id, usuario: usuarioId },
      { leido: true },
      { new: true }
    );
    console.log(`🔎 Resultado findOneAndUpdate for ${req.params.id}:`, notificacion)
    if (!notificacion) return res.status(404).json({ error: 'No encontrada' });
    res.json(notificacion);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

// Eliminar notificación
exports.eliminar = async (req, res) => {
  try {
    const usuarioId = req.user._id;
    const notificacion = await Notificacion.findOneAndDelete({ _id: req.params.id, usuario: usuarioId });
    if (!notificacion) return res.status(404).json({ error: 'No encontrada' });
    res.json({ exito: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
