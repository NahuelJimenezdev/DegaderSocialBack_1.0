const groupfoldersService = require('../services/groupfolders.service');

exports.createFolder = async (req, res) => {
  try {
    const f = await groupfoldersService.create(req.body);
    res.status(201).json(f);
  } catch (e) {
    console.error('❌ Error en groupfolders.controller.createFolder', e);
    res.status(500).json({ message: e.message });
  }
}

exports.listFolders = async (req, res) => {
  try {
    const list = await groupfoldersService.list(req.query);
    res.json(list);
  } catch (e) {
    console.error('❌ Error en groupfolders.controller.listFolders', e);
    res.status(500).json({ message: e.message });
  }
}

exports.getFolder = async (req, res) => {
  try {
    const f = await groupfoldersService.getById(req.params.id);
    if (!f) return res.status(404).json({ message: 'Carpeta no encontrada' });
    res.json(f);
  } catch (e) {
    console.error('❌ Error en groupfolders.controller.getFolder', e);
    res.status(500).json({ message: e.message });
  }
}

exports.addFile = async (req, res) => {
  try {
    const updated = await groupfoldersService.addFile(req.params.id, req.body.file);
    res.json(updated);
  } catch (e) {
    console.error('❌ Error en groupfolders.controller.addFile', e);
    res.status(500).json({ message: e.message });
  }
}
