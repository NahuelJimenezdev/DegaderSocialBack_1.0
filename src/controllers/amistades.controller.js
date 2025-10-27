// Imports globales
const Usuario = require('../models/usuarios.model');
const { emitirNotificacion } = require('../sockets/index');
const Notificacion = require('../models/notificaciones.model');

// Devuelve la lista de amigos y sugerencias del usuario autenticado
exports.listarAmigos = async (req, res) => {
  try {
    const userId = req.user._id;
    // populate full friend documents so we can access real field names
    const user = await Usuario.findById(userId).populate('amigos');
    if (!user) return res.status(404).json({ amigos: [], sugerencias: [], error: 'Usuario no encontrado' });

    // Amigos actuales
    const amigos = user.amigos.map(a => ({
      id: a._id,
      nombre: a.primernombreUsuario || a.nombre || '',
      apellido: a.primerapellidoUsuario || a.primerapellidoUsuario || a.apellido || '',
      avatar: a.perfil?.perfilUsuario || a.avatarUrl || '',
      ciudad: a.contacto?.ciudad || a.ciudad || a.ubicacion?.ciudad || '',
      provincia: a.contacto?.subdivision || a.provincia || a.ubicacion?.subdivision || '',
      pais: a.contacto?.paisCode || a.pais || a.ubicacion?.paisCode || '',
      fechaNacimientoUsuario: a.fechaNacimientoUsuario || a.fechaNacimiento || null,
      cumpleHoy: a.fechaNacimientoUsuario ? esCumpleHoy(a.fechaNacimientoUsuario) : (a.fechaNacimiento ? esCumpleHoy(a.fechaNacimiento) : false)
    }));

    // Sugerencias: usuarios que no son amigos ni tienen solicitudes pendientes/enviadas
    const todos = await Usuario.find({ _id: { $ne: userId } });
    const sugerencias = todos.filter(u =>
      !user.amigos.some(am => am._id.toString() === u._id.toString()) &&
      !(user.solicitudesPendientes || []).some(id => id.toString() === u._id.toString()) &&
      !(user.solicitudesEnviadas || []).some(id => id.toString() === u._id.toString())
    ).map(a => ({
      id: a._id,
      nombre: a.primernombreUsuario || a.nombre || '',
      apellido: a.primerapellidoUsuario || a.primerapellidoUsuario || a.apellido || '',
      avatar: a.perfil?.perfilUsuario || a.avatarUrl || '',
      ciudad: a.contacto?.ciudad || a.ciudad || a.ubicacion?.ciudad || '',
      provincia: a.contacto?.subdivision || a.provincia || a.ubicacion?.subdivision || '',
      pais: a.contacto?.paisCode || a.pais || a.ubicacion?.paisCode || '',
      fechaNacimientoUsuario: a.fechaNacimientoUsuario || a.fechaNacimiento || null,
      cumpleHoy: a.fechaNacimientoUsuario ? esCumpleHoy(a.fechaNacimientoUsuario) : (a.fechaNacimiento ? esCumpleHoy(a.fechaNacimiento) : false)
    }));

    return res.json({ amigos, sugerencias });
  } catch (e) {
    res.status(500).json({ amigos: [], sugerencias: [], error: e.message });
  }
};

// Utilidad para saber si hoy es el cumpleaños
function esCumpleHoy(fechaNacimiento) {
  const hoy = new Date();
  const fecha = new Date(fechaNacimiento);
  return hoy.getDate() === fecha.getDate() && hoy.getMonth() === fecha.getMonth();
}
// Consulta el estado de amistad entre el usuario autenticado y el usuario visitante
exports.estadoAmistad = async (req, res) => {
  try {
    const fromUserId = req.user._id;
    const toUserId = req.params.id;
    const fromUser = await Usuario.findById(fromUserId);
    const toUser = await Usuario.findById(toUserId);
    if (!fromUser || !toUser) return res.status(404).json({ estado: 'default', error: 'Usuario no encontrado' });

    // Si ya son amigos
    if (fromUser.amigos.includes(toUserId)) return res.json({ estado: 'aceptado' });
    // Si el usuario logueado envió la solicitud
    if (fromUser.solicitudesEnviadas && fromUser.solicitudesEnviadas.includes(toUserId)) return res.json({ estado: 'enviada' });
    // Si el usuario logueado recibió la solicitud
    if (fromUser.solicitudesPendientes && fromUser.solicitudesPendientes.includes(toUserId)) return res.json({ estado: 'recibida' });

    return res.json({ estado: 'default' });
  } catch (e) {
    res.status(500).json({ estado: 'default', error: e.message });
  }
};
exports.solicitarAmistad = async (req, res) => {
  try {
    const fromUserId = req.user._id;
    const toUserId = req.body.usuarioId;

    // Validación básica
    if (String(fromUserId) === String(toUserId)) {
      return res.status(400).json({ exito: false, error: 'No puedes enviarte una solicitud de amistad a ti mismo.' });
    }

    console.log('🔗 Solicitud de amistad:', { fromUserId, toUserId });

    // Consultar usuarios una sola vez
    const fromUser = await Usuario.findById(fromUserId);
    const toUser = await Usuario.findById(toUserId);

    if (!fromUser || !toUser) {
      console.error('❌ Usuario no encontrado:', { fromUserId, toUserId });
      return res.status(404).json({ exito: false, error: 'Usuario no encontrado' });
    }

    // VALIDACIONES CRÍTICAS: Prevenir duplicados

    // 1. Si ya son amigos
    if (fromUser.amigos && fromUser.amigos.includes(toUserId)) {
      return res.status(400).json({ exito: false, error: 'Ya son amigos' });
    }

    // 2. Si ya hay una solicitud pendiente (fromUser -> toUser)
    if (fromUser.solicitudesEnviadas && fromUser.solicitudesEnviadas.includes(toUserId)) {
      return res.status(400).json({ exito: false, error: 'Ya enviaste una solicitud a este usuario' });
    }

    // 3. Si ya hay una solicitud pendiente (toUser -> fromUser)
    if (fromUser.solicitudesPendientes && fromUser.solicitudesPendientes.includes(toUserId)) {
      return res.status(400).json({ exito: false, error: 'Este usuario ya te envió una solicitud. Revisa tus notificaciones.' });
    }

    // Agregar a solicitudesPendientes del destinatario
    if (!toUser.solicitudesPendientes) toUser.solicitudesPendientes = [];
    if (!toUser.solicitudesPendientes.includes(fromUserId)) {
      toUser.solicitudesPendientes.push(fromUserId);
      await toUser.save();
      console.log('✅ solicitudesPendientes actualizado:', toUser.solicitudesPendientes);
    }

    // Agregar a solicitudesEnviadas del origen
    if (!fromUser.solicitudesEnviadas) fromUser.solicitudesEnviadas = [];
    if (!fromUser.solicitudesEnviadas.includes(toUserId)) {
      fromUser.solicitudesEnviadas.push(toUserId);
      await fromUser.save();
      console.log('✅ solicitudesEnviadas actualizado:', fromUser.solicitudesEnviadas);
    }

    // Crear notificación en la base de datos
    console.log(`🔔 Creando notificación para usuario: ${toUserId}`);
    const noti = await Notificacion.create({
      usuario: toUserId,
      tipo: 'amistad',
      mensaje: `${req.user.primernombreUsuario} te envió una solicitud de amistad`,
      remitenteId: fromUserId, // Agregar remitenteId directamente
      datos: { fromUserId, nombre: req.user.primernombreUsuario, avatar: req.user.perfil?.perfilUsuario }
    });
    console.log(`✅ Notificación creada:`, noti);

    // Emitir por socket.io
    console.log(`📡 Emitiendo notificación por socket a usuario: ${toUserId}`);
    emitirNotificacion(toUserId, noti);
    console.log(`📤 Notificación emitida exitosamente`);

    res.json({ exito: true });
  } catch (e) {
    console.error('❌ Error en solicitarAmistad:', e);
    res.status(500).json({ exito: false, error: e.message });
  }
};


exports.aceptarAmistad = async (req, res) => {
  try {
    const fromUserId = req.user._id; // quien acepta
    const toUserId = req.body.usuarioId; // quien envió la solicitud
    const fromUser = await Usuario.findById(fromUserId);
    const toUser = await Usuario.findById(toUserId);
    if (!fromUser || !toUser) return res.status(404).json({ exito: false, error: 'Usuario no encontrado' });

    // Eliminar la solicitud pendiente y enviada
    fromUser.solicitudesPendientes = fromUser.solicitudesPendientes.filter(id => id.toString() !== toUserId);
    toUser.solicitudesEnviadas = toUser.solicitudesEnviadas.filter(id => id.toString() !== fromUserId);

    // Agregar a amigos
    if (!fromUser.amigos.includes(toUserId)) fromUser.amigos.push(toUserId);
    if (!toUser.amigos.includes(fromUserId)) toUser.amigos.push(fromUserId);

    await fromUser.save();
    await toUser.save();

    const noti = await Notificacion.create({
      usuario: toUserId,
      tipo: 'amistad',
      mensaje: `${fromUser.primernombreUsuario} aceptó tu solicitud de amistad`,
      datos: { fromUserId, nombre: fromUser.primernombreUsuario, avatar: fromUser.perfil?.perfilUsuario }
    });
    emitirNotificacion(toUserId, noti);
    res.json({ exito: true });
  } catch (e) {
    console.error('❌ Error en aceptarAmistad:', e);
    res.status(500).json({ exito: false, error: e.message });
  }
};

exports.rechazarAmistad = async (req, res) => {
  try {
    const fromUserId = req.user._id; // quien rechaza
    const toUserId = req.body.usuarioId; // quien envió la solicitud
    const fromUser = await Usuario.findById(fromUserId);
    const toUser = await Usuario.findById(toUserId);
    if (!fromUser || !toUser) return res.status(404).json({ exito: false, error: 'Usuario no encontrado' });

    // Eliminar la solicitud pendiente y enviada
    fromUser.solicitudesPendientes = fromUser.solicitudesPendientes.filter(id => id.toString() !== toUserId);
    toUser.solicitudesEnviadas = toUser.solicitudesEnviadas.filter(id => id.toString() !== fromUserId);

    await fromUser.save();
    await toUser.save();

    const noti = await Notificacion.create({
      usuario: toUserId,
      tipo: 'amistad',
      mensaje: `${fromUser.primernombreUsuario} rechazó tu solicitud de amistad`,
      datos: { fromUserId, nombre: fromUser.primernombreUsuario, avatar: fromUser.perfil?.perfilUsuario }
    });
    emitirNotificacion(toUserId, noti);
    res.json({ exito: true });
  } catch (e) {
    console.error('❌ Error en rechazarAmistad:', e);
    res.status(500).json({ exito: false, error: e.message });
  }
};

exports.cancelarAmistad = async (req, res) => {
  try {
    const fromUserId = req.user._id; // quien cancela
    const toUserId = req.body.usuarioId; // destinatario
    const fromUser = await Usuario.findById(fromUserId);
    const toUser = await Usuario.findById(toUserId);
    if (!fromUser || !toUser) return res.status(404).json({ exito: false, error: 'Usuario no encontrado' });

    // Eliminar la solicitud enviada y pendiente
    fromUser.solicitudesEnviadas = fromUser.solicitudesEnviadas.filter(id => id.toString() !== toUserId);
    toUser.solicitudesPendientes = toUser.solicitudesPendientes.filter(id => id.toString() !== fromUserId);

    await fromUser.save();
    await toUser.save();

    const noti = await Notificacion.create({
      usuario: toUserId,
      tipo: 'amistad',
      mensaje: `${fromUser.primernombreUsuario} canceló la solicitud de amistad`,
      datos: { fromUserId, nombre: fromUser.primernombreUsuario, avatar: fromUser.perfil?.perfilUsuario }
    });
    emitirNotificacion(toUserId, noti);
    res.json({ exito: true });
  } catch (e) {
    console.error('❌ Error en cancelarAmistad:', e);
    res.status(500).json({ exito: false, error: e.message });
  }
};
