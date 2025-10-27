const resourcesService = require('../services/resources.service');

exports.createResource = async (req, res) => {
  try {
    const r = await resourcesService.create(req.body, req.user);
    res.status(201).json(r);
  } catch (e) {
    console.error('❌ Error en resources.controller.createResource', e);
    res.status(500).json({ message: e.message });
  }
}

exports.listResources = async (req, res) => {
  try {
    const list = await resourcesService.list(req.query);
    res.json(list);
  } catch (e) {
    console.error('❌ Error en resources.controller.listResources', e);
    res.status(500).json({ message: e.message });
  }
}

exports.getResource = async (req, res) => {
  try {
    const r = await resourcesService.getById(req.params.id);
    if (!r) return res.status(404).json({ message: 'Recurso no encontrado' });
    res.json(r);
  } catch (e) {
    console.error('❌ Error en resources.controller.getResource', e);
    res.status(500).json({ message: e.message });
  }
}
