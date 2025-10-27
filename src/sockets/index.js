const jwt = require('jsonwebtoken');
const Usuario = require('../models/usuarios.model');
const GroupMessage = require('../models/groupmessages.model');

const JWT_SECRET = process.env.JWT_SECRET || 'tu_clave_secreta_super_segura';

let ioInstance = null;

// Mapa para mantener usuarios activos por grupo: groupId -> Set(userId)
const activeUsersByGroup = new Map();

function emitirNotificacion(usuarioId, notificacion) {
  console.log(`🔔 emitirNotificacion llamada para usuario: ${usuarioId}`);
  console.log(`📦 Notificación a enviar:`, JSON.stringify(notificacion, null, 2));

  if (ioInstance) {
    const room = `user:${usuarioId}`;
    console.log(`📡 Emitiendo 'notification' al room: ${room}`);

    // Verificar cuántos sockets hay en el room
    const socketsInRoom = ioInstance.sockets.adapter.rooms.get(room);
    const socketCount = socketsInRoom ? socketsInRoom.size : 0;
    console.log(`👥 Sockets en room ${room}:`, socketCount);

    if (socketCount === 0) {
      console.warn(`⚠️ No hay sockets conectados en el room ${room}`);
      console.log(`📊 Rooms activos:`, Array.from(ioInstance.sockets.adapter.rooms.keys()));
    } else {
      console.log(`✅ Emitiendo a ${socketCount} socket(s)`);
    }

    ioInstance.to(room).emit('notification', notificacion);
    console.log(`✅ Evento 'notification' emitido al room ${room}`);
  } else {
    console.error('❌ ioInstance no disponible - Socket.io no inicializado');
  }
}

function emitirMensaje(usuarioId, mensaje) {
  console.log(`📨 emitirMensaje llamada para usuario: ${usuarioId}`);
  if (!ioInstance) return console.error('❌ ioInstance no disponible - Socket.io no inicializado');
  const room = `user:${usuarioId}`;
  ioInstance.to(room).emit('message', mensaje);
  console.log(`✅ Evento 'message' emitido al room ${room}`);
}

module.exports = (io) => {
  ioInstance = io;
  // Middleware de autenticación para sockets
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      console.log('Socket auth - Token presente:', !!token);
      if (token) {
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await Usuario.findById(decoded.id);
        socket.user = user;
        console.log('Usuario autenticado en socket:', user ? user.correoUsuario : 'no encontrado');
      } else {
        console.log('No token en socket');
      }
      next();
    } catch (err) {
      console.log('Error en auth socket:', err.message);
      // Permitir conexión sin autenticación para funciones públicas
      next();
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Socket conectado: ${socket.id}${socket.user ? ` - ${socket.user.correoUsuario}` : ''}`);

    // Usuario autenticado se une a su room personal
    if (socket.user) {
      const userRoom = `user:${socket.user._id}`;
      socket.join(userRoom);
      console.log(`✅ Usuario autenticado ${socket.user.correoUsuario} se unió automáticamente al room: ${userRoom}`);

      // Notificar conexión a amigos
      socket.user.amigos?.forEach(amigoId => {
        socket.to(`user:${amigoId}`).emit('user:online', {
          userId: socket.user._id,
          nombre: socket.user.primernombreUsuario
        });
      });
    }

    // === EVENTOS DE PUBLICACIONES ===
    socket.on('post:new', (post) => {
      // Si el socket está autenticado, emitir solo a rooms relevantes (autor + amigos)
      try {
        if (socket.user && socket.user._id) {
          // Emitir al autor
          io.to(`user:${socket.user._id}`).emit('post:created', post);

          // Emitir a cada amigo del autor si existe la lista
          (socket.user.amigos || []).forEach(amigoId => {
            io.to(`user:${amigoId}`).emit('post:created', post);
          });
          console.log(`📡 post:new emitido desde socket ${socket.id} a autor y ${(socket.user.amigos || []).length} amigos`);
        } else {
          // Si no está autenticado, NO emitir la publicación — responder con error al emisor
          console.warn(`⚠️ post:new recibido desde socket no autenticado (socket ${socket.id}) - rechazo`);
          try {
            socket.emit('error:unauthenticated', { message: 'Debes iniciar sesión para crear publicaciones en tiempo real' });
          } catch (emitErr) {
            console.warn('⚠️ No se pudo notificar al socket emisor sobre la autenticación faltante', emitErr);
          }
          return;
        }
      } catch (ePost) {
        console.warn('⚠️ Error al emitir post:new, emitiendo globalmente', ePost);
        io.emit('post:created', post);
      }
    });

    // === EVENTOS DE NOTIFICACIONES ===
    socket.on('subscribeNotifications', ({ userId }) => {
      console.log(`🔔 subscribeNotifications recibido de socket ${socket.id} para userId: ${userId}`);
      if (userId) {
        const room = `user:${userId}`;

        // Verificar si ya está en el room
        if (socket.rooms.has(room)) {
          console.log(`ℹ️ Socket ${socket.id} ya está en el room: ${room}`);
        } else {
          socket.join(room);
          console.log(`✅ Socket ${socket.id} se unió manualmente al room: ${room}`);
        }

        // Verificar rooms del socket
        console.log(`📍 Rooms actuales del socket ${socket.id}:`, Array.from(socket.rooms));

        // Verificar total de sockets en el room
        const socketsInRoom = socket.nsp.adapter.rooms.get(room);
        console.log(`👥 Total sockets en room ${room}:`, socketsInRoom ? socketsInRoom.size : 0);
      } else {
        console.warn(`⚠️ subscribeNotifications sin userId válido`);
      }
    });

    // === EVENTOS DE AMISTAD ===
    socket.on('amistad:actualizada', ({ usuarioId, accion, nuevoEstado }) => {
      console.log(`👥 Evento amistad:actualizada recibido:`, { usuarioId, accion, nuevoEstado });

      if (usuarioId) {
        // Emitir al usuario afectado para que actualice su estado de amistad
        const targetRoom = `user:${usuarioId}`;
        io.to(targetRoom).emit('amistad:actualizada', {
          usuarioId: socket.user?._id, // El usuario que realizó la acción
          accion,
          nuevoEstado
        });

        console.log(`✅ Estado de amistad actualizado emitido al room: ${targetRoom}`);
      } else {
        console.warn(`⚠️ amistad:actualizada sin usuarioId válido`);
      }
    });

    // Permitir que el cliente se una a rooms (por ejemplo post:postId)
    socket.on('room:join', (room) => {
      try {
        socket.join(room)
        console.log(`Socket ${socket.id} joined room ${room}`)
      } catch (e) {
        // ...existing code...
      }
    });

    // === EVENTOS DE GRUPOS ===
    socket.on('joinGroup', (groupId) => {
      console.log('joinGroup recibido, groupId:', groupId, 'socket.user:', !!socket.user);
      if (socket.user) {
        socket.join(`group:${groupId}`)
        console.log(`Usuario ${socket.user._id} se unió al grupo ${groupId}`)

        // Agregar usuario a la lista de activos
        if (!activeUsersByGroup.has(groupId)) {
          activeUsersByGroup.set(groupId, new Set())
        }
        activeUsersByGroup.get(groupId).add(socket.user._id.toString())

        // Emitir evento de usuario unido al grupo
        io.to(`group:${groupId}`).emit('user:joined', {
          userId: socket.user._id.toString(),
          userName: `${socket.user.primernombreUsuario} ${socket.user.primerapellidoUsuario}`.trim(),
          timestamp: new Date()
        })

        console.log(`Usuarios activos en grupo ${groupId}:`, activeUsersByGroup.get(groupId).size)
      } else {
        console.log('Socket no autenticado, no se une al grupo');
      }
    })

    socket.on('leaveGroup', (groupId) => {
      socket.leave(`group:${groupId}`)
      console.log(`Usuario ${socket.user._id} dejó el grupo ${groupId}`)

      // Remover usuario de la lista de activos
      if (activeUsersByGroup.has(groupId)) {
        activeUsersByGroup.get(groupId).delete(socket.user._id.toString())

        // Emitir evento de usuario que dejó el grupo
        io.to(`group:${groupId}`).emit('user:left', {
          userId: socket.user._id.toString(),
          userName: `${socket.user.primernombreUsuario} ${socket.user.primerapellidoUsuario}`.trim(),
          timestamp: new Date()
        })

        console.log(`Usuarios activos en grupo ${groupId}:`, activeUsersByGroup.get(groupId).size)
      }
    })

    socket.on('sendGroupMessage', async (data) => {
      try {
        const { groupId, content, attachments } = data
        if (!socket.user) return
        const message = new GroupMessage({
          groupId,
          sender: socket.user._id,
          content,
          attachments: attachments || []
        })
        await message.save()
        await message.populate('sender', 'primernombreUsuario primerapellidoUsuario correoUsuario perfil')
        io.to(`group:${groupId}`).emit('groupMessage', message)
      } catch (e) {
        console.error('Error sending group message:', e)
      }
    })

    // Manejar desconexión para limpiar usuarios activos
    socket.on('disconnect', () => {
      console.log(`Socket ${socket.id} desconectado`)

      // Limpiar usuario de todos los grupos donde estaba activo
      for (const [groupId, users] of activeUsersByGroup.entries()) {
        if (socket.user && users.has(socket.user._id.toString())) {
          users.delete(socket.user._id.toString())

          // Emitir evento de usuario que dejó el grupo
          io.to(`group:${groupId}`).emit('user:left', {
            userId: socket.user._id.toString(),
            userName: socket.user ? `${socket.user.primernombreUsuario} ${socket.user.primerapellidoUsuario}`.trim() : 'Usuario',
            timestamp: new Date()
          })

          console.log(`Usuario ${socket.user._id} removido de grupo ${groupId} por desconexión`)
        }
      }
    })
  });
};


module.exports.emitirNotificacion = emitirNotificacion;
module.exports.emitirMensaje = emitirMensaje;

// Función para emitir evento de nueva publicación en grupo
function emitirNuevaPublicacionGrupo(groupId, postData) {
  if (ioInstance) {
    ioInstance.to(`group:${groupId}`).emit('group:post:created', postData);
    console.log(`📡 Evento group:post:created emitido al grupo ${groupId}`);
  }
}

// Función para emitir evento de solicitud de ingreso
function emitirSolicitudIngreso(groupId, requestData) {
  if (ioInstance) {
    ioInstance.to(`group:${groupId}`).emit('group:join:requested', requestData);
    console.log(`📡 Evento group:join:requested emitido al grupo ${groupId}`);
  }
}

module.exports.emitirNuevaPublicacionGrupo = emitirNuevaPublicacionGrupo;
module.exports.emitirSolicitudIngreso = emitirSolicitudIngreso;
