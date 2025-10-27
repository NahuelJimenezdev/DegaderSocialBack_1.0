const eventosService = require('../services/eventos.service');

exports.createEvento = async (req, res) => {
  try {
    const evento = await eventosService.create(req.body);
    res.status(201).json(evento);
  } catch (e) {
    console.error('❌ Error en eventos.controller.createEvento', e);
    res.status(500).json({ message: e.message });
  }
}

exports.listEventos = async (req, res) => {
  try {
    const list = await eventosService.list(req.query);
    res.json(list);
  } catch (e) {
    console.error('❌ Error en eventos.controller.listEventos', e);
    res.status(500).json({ message: e.message });
  }
}

exports.getEvento = async (req, res) => {
  try {
    const ev = await eventosService.getById(req.params.id);
    if (!ev) return res.status(404).json({ message: 'Evento no encontrado' });
    res.json(ev);
  } catch (e) {
    console.error('❌ Error en eventos.controller.getEvento', e);
    res.status(500).json({ message: e.message });
  }
}

exports.updateEvento = async (req, res) => {
  try {
    const updated = await eventosService.update(req.params.id, req.body);
    res.json(updated);
  } catch (e) {
    console.error('❌ Error en eventos.controller.updateEvento', e);
    res.status(500).json({ message: e.message });
  }
}

exports.deleteEvento = async (req, res) => {
  try {
    await eventosService.remove(req.params.id);
    res.status(204).end();
  } catch (e) {
    console.error('❌ Error en eventos.controller.deleteEvento', e);
    res.status(500).json({ message: e.message });
  }
}

exports.register = async (req, res) => {
  try {
    const updated = await eventosService.register(req.params.id, req.body.userId);
    res.json(updated);
  } catch (e) {
    console.error('❌ Error en eventos.controller.register', e);
    res.status(500).json({ message: e.message });
  }
}
