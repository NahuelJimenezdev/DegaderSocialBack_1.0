const User = require('../models/usuarios.model');
// const Grupo = require('../models/grupos.model'); // cuando existan
// const Iglesia = require('../models/iglesias.model'); // cuando existan

exports.searchAll = async (req, res) => {
  const q = req.query.q?.trim();
  if (!q || q.length < 2) {
    return res.status(400).json({ exito: false, mensaje: 'Consulta demasiado corta', resultados: {}, total: 0 });
  }
  try {
    // Buscar usuarios por nombre/apellido
    const usuarios = await User.find({
      $or: [
        { primernombreUsuario: { $regex: q, $options: 'i' } },
        { primerapellidoUsuario: { $regex: q, $options: 'i' } }
      ],
      _id: { $ne: req.user._id }
    }).limit(10);

    // const grupos = [];
    // const iglesias = [];
    // Cuando existan, buscar también grupos e iglesias

    const total = usuarios.length; // + grupos.length + iglesias.length
    res.json({
      exito: true,
      resultados: {
        usuarios,
        // grupos,
        // iglesias
      },
      total
    });
  } catch (err) {
    res.status(500).json({ exito: false, mensaje: 'Error en búsqueda', resultados: {}, total: 0 });
  }
};
