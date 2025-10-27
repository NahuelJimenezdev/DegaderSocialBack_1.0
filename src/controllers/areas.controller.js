const areasService = require('../services/areas.service');

exports.createArea = async (req, res) => {
  try {
    const area = await areasService.create(req.body, req.user);
    res.status(201).json(area);
  } catch (e) {
    console.error('❌ Error en areas.controller.createArea', e);
    res.status(500).json({ message: e.message });
  }
}

exports.listAreas = async (req, res) => {
  try {
    const list = await areasService.list();
    res.json(list);
  } catch (e) {
    console.error('❌ Error en areas.controller.listAreas', e);
    res.status(500).json({ message: e.message });
  }
}

exports.getArea = async (req, res) => {
  try {
    const area = await areasService.getById(req.params.id);
    if (!area) return res.status(404).json({ message: 'Area no encontrada' });
    res.json(area);
  } catch (e) {
    console.error('❌ Error en areas.controller.getArea', e);
    res.status(500).json({ message: e.message });
  }
}

exports.updateArea = async (req, res) => {
  try {
    const updated = await areasService.update(req.params.id, req.body, req.user);
    res.json(updated);
  } catch (e) {
    console.error('❌ Error en areas.controller.updateArea', e);
    res.status(500).json({ message: e.message });
  }
}

exports.deleteArea = async (req, res) => {
  try {
    await areasService.remove(req.params.id, req.user);
    res.status(204).end();
  } catch (e) {
    console.error('❌ Error en areas.controller.deleteArea', e);
    res.status(500).json({ message: e.message });
  }
}
