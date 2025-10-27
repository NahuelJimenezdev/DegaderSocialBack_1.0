const mailsService = require('../services/internalmails.service');

exports.sendMail = async (req, res) => {
  try {
    const mail = await mailsService.send(req.body);
    res.status(201).json(mail);
  } catch (e) {
    console.error('❌ Error en internalmails.controller.sendMail', e);
    res.status(500).json({ message: e.message });
  }
}

exports.listMails = async (req, res) => {
  try {
    const list = await mailsService.list(req.query);
    res.json(list);
  } catch (e) {
    console.error('❌ Error en internalmails.controller.listMails', e);
    res.status(500).json({ message: e.message });
  }
}
