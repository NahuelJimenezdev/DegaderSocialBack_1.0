const Publicacion = require('../models/publicaciones.model');
const User = require('../models/usuarios.model');
const { getIo } = require('../lib/io')
const { emitirNuevaPublicacionGrupo } = require('../sockets/index')

exports.create = async ({ authorId, text, imageUrl, videoUrl, images = [], videos = [], target }) => {
  const user = await User.findById(authorId).lean();
  if (!user) throw new Error('Autor no encontrado');

  const postData = {
    author: {
      _id: user._id,
      name: `${user.primernombreUsuario ?? ''} ${user.primerapellidoUsuario ?? ''}`.trim() || 'Usuario',
      avatar: user.perfil?.perfilUsuario || '/avatars/default-blue.png'
    },
    text
  };

  // Agregar target si se proporciona
  if (target) {
    postData.target = target;
  }

  // Solo agregar campos si realmente tienen contenido
  if (imageUrl && imageUrl.trim()) {
    postData.imageUrl = imageUrl.trim();
  }

  if (videoUrl && videoUrl.trim()) {
    postData.videoUrl = videoUrl.trim();
  }

  if (images && images.length > 0) {
    postData.images = images;
  }

  if (videos && videos.length > 0) {
    postData.videos = videos;
  }

  const post = await Publicacion.create(postData);
  await User.findByIdAndUpdate(authorId, { $inc: { 'stats.publicaciones': 1 } }, { new: false });

  // Emitir evento socket para publicación creada en tiempo real
  try {
    const io = getIo();
    if (io) {
      // Emitir solo a los usuarios que deberían ver la publicación:
      // el autor y sus amigos (rooms: user:<id>)
      try {
        // Obtener lista de amigos del autor
        const author = await User.findById(authorId).populate('amigos');
        const recipientIds = [authorId];
        if (author && Array.isArray(author.amigos)) {
          author.amigos.forEach(a => {
            if (a && a._id) recipientIds.push(a._id.toString());
          });
        }

        // Emitir a cada room de usuario
        recipientIds.forEach(id => {
          io.to(`user:${id}`).emit('post:created', post);
        });

        console.log(`📡 Evento socket post:created emitido a ${recipientIds.length} room(s)`);
      } catch (eEmit) {
        // Fallback: emitir globalmente si algo falla al determinar destinatarios
        console.warn('⚠️ No se pudo emitir solo a rooms específicas, emitiendo globalmente', eEmit);
        io.emit('post:created', post);
      }
    }

    // Emitir evento específico para publicaciones de grupo
    if (target && target.type === 'group' && target.id) {
      try {
        emitirNuevaPublicacionGrupo(target.id, {
          ...post.toObject(),
          author: post.author
        });
      } catch (e) {
        console.warn('No se pudo emitir evento de publicación de grupo', e);
      }
    }
  } catch (e) {
    console.warn('No se pudo emitir evento socket post:created', e);
  }

  return post;
};

exports.listByUser = async (userId) => {
  return Publicacion.find({ 'author._id': userId }).sort({ createdAt: -1 });
};

exports.addComment = async ({ postId, authorId, text, images = [], videos = [] }) => {
  console.log('🔍 Servicio addComment:', { postId, authorId, text });

  const user = await User.findById(authorId).lean();
  console.log('👤 Usuario encontrado:', user ? 'Sí' : 'No');

  if (!user) throw new Error('Autor no encontrado');

  const comment = {
    author: {
      _id: user._id,
      name: `${user.primernombreUsuario ?? ''} ${user.primerapellidoUsuario ?? ''}`.trim() || 'Usuario',
      avatar: user.perfil?.perfilUsuario || '/avatars/default-blue.png'
    },
    text,
    images,
    videos,
    createdAt: new Date()
  };

  console.log('💬 Comentario a agregar:', comment);

  const result = await Publicacion.findByIdAndUpdate(
    postId,
    { $push: { comments: comment } },
    { new: true }
  );

  console.log('📄 Post actualizado:', result ? 'Sí' : 'No');
  console.log('📊 Total comentarios:', result?.comments?.length);

  // Emitir evento socket para tiempo real
  try {
    const io = getIo();
    if (io) {
      // Obtener el comentario recién agregado (último en el array)
      const newComment = result.comments[result.comments.length - 1];
      io.to(`post:${postId}`).emit('comment:added', {
        postId,
        comment: newComment
      });
      console.log('📡 Evento socket comment:added emitido');
      // Si la publicación pertenece a un grupo, emitir también al room del grupo
      try {
        const postDoc = result;
        if (postDoc && postDoc.target && postDoc.target.type === 'group' && postDoc.target.id) {
          io.to(`group:${postDoc.target.id}`).emit('group:post:commented', {
            postId,
            comment: newComment
          });
          console.log('📡 Evento socket group:post:commented emitido al grupo', postDoc.target.id);
        }
      } catch (eGroup) {
        console.warn('No se pudo emitir evento group:post:commented', eGroup);
      }
    }
  } catch (e) {
    console.warn('No se pudo emitir evento socket comment:added', e);
  }

  return result;
};

exports.addReply = async ({ postId, commentId, authorId, text, images = [], videos = [] }) => {
  console.log('🔍 Servicio addReply:', { postId, commentId, authorId, text });

  const user = await User.findById(authorId).lean();
  console.log('👤 Usuario encontrado para respuesta:', user ? 'Sí' : 'No');

  if (!user) throw new Error('Autor no encontrado');

  const reply = {
    author: {
      _id: user._id,
      name: `${user.primernombreUsuario ?? ''} ${user.primerapellidoUsuario ?? ''}`.trim() || 'Usuario',
      avatar: user.perfil?.perfilUsuario || '/avatars/default-blue.png'
    },
    text,
    images,
    videos,
    createdAt: new Date()
  };

  console.log('🔄 Respuesta a agregar:', reply);

  const result = await Publicacion.findOneAndUpdate(
    { _id: postId, 'comments._id': commentId },
    { $push: { 'comments.$.replies': reply } },
    { new: true }
  );

  console.log('📄 Post actualizado con respuesta:', result ? 'Sí' : 'No');
  console.log('📊 Comentario encontrado:', result?.comments?.find(c => c._id.toString() === commentId) ? 'Sí' : 'No');

  // Emitir evento socket para tiempo real
  try {
    const io = getIo();
    if (io) {
      const updatedComment = result?.comments?.find(c => c._id.toString() === commentId);
      if (updatedComment) {
        // Obtener la respuesta recién agregada (última en el array de replies)
        const newReply = updatedComment.replies[updatedComment.replies.length - 1];
        io.to(`post:${postId}`).emit('reply:added', {
          postId,
          commentId,
          reply: newReply
        });
        console.log('📡 Evento socket reply:added emitido');
        // Emitir también al room del grupo si el post tiene target group
        try {
          const postDoc = result;
          if (postDoc && postDoc.target && postDoc.target.type === 'group' && postDoc.target.id) {
            io.to(`group:${postDoc.target.id}`).emit('group:post:replied', {
              postId,
              commentId,
              reply: newReply
            });
            console.log('📡 Evento socket group:post:replied emitido al grupo', postDoc.target.id);
          }
        } catch (eGroupReply) {
          console.warn('No se pudo emitir evento group:post:replied', eGroupReply);
        }
      }
    }
  } catch (e) {
    console.warn('No se pudo emitir evento socket reply:added', e);
  }

  return result;
};

exports.toggleCommentLike = async ({ postId, commentId, userId }) => {
  console.log('🔁 toggleCommentLike', { postId, commentId, userId });

  const uid = userId

  // Leer estado actual del comentario
  const post = await Publicacion.findById(postId).lean()
  if (!post) throw new Error('Publicación no encontrada')
  const comment = (post.comments || []).find(c => String(c._id) === String(commentId))
  if (!comment) throw new Error('Comentario no encontrado')

  const already = (comment.likedBy || []).some(id => String(id) === String(uid))

  try {
    if (!already) {
      await Publicacion.updateOne(
        { _id: postId, 'comments._id': commentId },
        { $addToSet: { 'comments.$.likedBy': uid } }
      )
    } else {
      await Publicacion.updateOne(
        { _id: postId, 'comments._id': commentId },
        { $pull: { 'comments.$.likedBy': uid } }
      )
    }

    // Recalcular likes basados en la longitud real
    const fresh = await Publicacion.findById(postId).lean()
    const freshComment = (fresh.comments || []).find(c => String(c._id) === String(commentId))
    const likesCount = (freshComment?.likedBy || []).length

    await Publicacion.updateOne(
      { _id: postId, 'comments._id': commentId },
      { $set: { 'comments.$.likes': likesCount } }
    )

    // Emitir evento
    try {
      const io = getIo()
      if (io) io.to(`post:${postId}`).emit('comment:liked', { postId, commentId, userId: uid, isLike: !already })
    } catch (e) {
      console.warn('No se pudo emitir evento socket comment:liked', e)
    }

    const updatedPost = await Publicacion.findById(postId)
    return updatedPost
  } catch (e) {
    console.error('Error en toggleCommentLike atomic ops', e)
    throw e
  }
}

exports.toggleReplyLike = async ({ postId, commentId, replyId, userId }) => {
  console.log('🔁 toggleReplyLike', { postId, commentId, replyId, userId });

  const uid = userId

  const post = await Publicacion.findById(postId).lean()
  if (!post) throw new Error('Publicación no encontrada')
  const comment = (post.comments || []).find(c => String(c._id) === String(commentId))
  if (!comment) throw new Error('Comentario no encontrado')
  const reply = (comment.replies || []).find(r => String(r._id) === String(replyId))
  if (!reply) throw new Error('Respuesta no encontrada')

  const already = (reply.likedBy || []).some(id => String(id) === String(uid))

  try {
    if (!already) {
      await Publicacion.updateOne(
        { _id: postId },
        { $addToSet: { 'comments.$[c].replies.$[r].likedBy': uid } },
        { arrayFilters: [{ 'c._id': commentId }, { 'r._id': replyId }] }
      )
    } else {
      await Publicacion.updateOne(
        { _id: postId },
        { $pull: { 'comments.$[c].replies.$[r].likedBy': uid } },
        { arrayFilters: [{ 'c._id': commentId }, { 'r._id': replyId }] }
      )
    }

    const fresh = await Publicacion.findById(postId).lean()
    const freshComment = (fresh.comments || []).find(c => String(c._id) === String(commentId))
    const freshReply = (freshComment?.replies || []).find(r => String(r._id) === String(replyId))
    const likesCount = (freshReply?.likedBy || []).length

    await Publicacion.updateOne(
      { _id: postId },
      { $set: { 'comments.$[c].replies.$[r].likes': likesCount } },
      { arrayFilters: [{ 'c._id': commentId }, { 'r._id': replyId }] }
    )

    try {
      const io = getIo()
      if (io) io.to(`post:${postId}`).emit('reply:liked', { postId, commentId, replyId, userId: uid, isLike: !already })
    } catch (e) {
      console.warn('No se pudo emitir evento socket reply:liked', e)
    }

    const updatedPost = await Publicacion.findById(postId)
    return updatedPost
  } catch (e) {
    console.error('Error en toggleReplyLike atomic ops', e)
    throw e
  }
}

exports.togglePostLike = async ({ postId, userId }) => {
  console.log('🔁 togglePostLike', { postId, userId });

  const uid = userId
  const post = await Publicacion.findById(postId).lean()
  if (!post) throw new Error('Publicación no encontrada')

  const already = (post.likedBy || []).some(id => id?.toString() === String(uid))
  let updated = null
  try {
    if (!already) {
      // agregar de forma atómica evitando duplicados
      await Publicacion.findByIdAndUpdate(postId, { $addToSet: { likedBy: uid } })
    } else {
      await Publicacion.findByIdAndUpdate(postId, { $pull: { likedBy: uid } })
    }

    // sincronizar contador de likes con la longitud real del array
    const fresh = await Publicacion.findById(postId).lean()
    const likesCount = (fresh.likedBy || []).length
    updated = await Publicacion.findByIdAndUpdate(postId, { $set: { likes: likesCount } }, { new: true })

    // emitir evento indicando si fue like o unlike
    try {
      const io = getIo()
      if (io) {
        io.to(`post:${postId}`).emit('post:liked', { postId, userId: uid, isLike: !already })
      }
    } catch (e) {
      console.warn('No se pudo emitir evento socket post:liked', e)
    }
  } catch (e) {
    console.error('Error en togglePostLike atomic operations', e)
    throw e
  }

  return updated
}

// Nuevo servicio para obtener feed del usuario (sus publicaciones + las de sus amigos)
exports.getFeed = async (userId) => {
  try {
    console.log('🔍 Obteniendo amigos para usuario:', userId);

    // Buscar el usuario y sus amigos
    const user = await User.findById(userId).populate('amigos');
    if (!user) throw new Error('Usuario no encontrado');

    console.log(`👥 Usuario tiene ${user.amigos.length} amigos`);

    // Crear lista de IDs: usuario actual + amigos
    const userIds = [userId, ...user.amigos.map(amigo => amigo._id)];
    console.log(`📋 Buscando publicaciones de ${userIds.length} usuarios`);

    // Buscar publicaciones de todos esos usuarios, pero solo las públicas (no de grupos)
    const posts = await Publicacion.find({
      'author._id': { $in: userIds },
      $or: [
        { 'target.type': { $ne: 'group' } }, // No es de grupo
        { 'target': { $exists: false } }    // O no tiene target definido (compatibilidad hacia atrás)
      ]
    }).sort({ createdAt: -1 });

    console.log(`📰 Encontradas ${posts.length} publicaciones para el feed`);
    return posts;

  } catch (error) {
    console.error('❌ Error en getFeed service:', error);
    throw error;
  }
}

// Nuevo servicio para obtener publicaciones de un grupo específico
exports.getGroupPosts = async (groupId) => {
  try {
    console.log('🔍 Obteniendo publicaciones del grupo:', groupId);

    // Buscar publicaciones que tengan target.type = 'group' y target.id = groupId
    const posts = await Publicacion.find({
      'target.type': 'group',
      'target.id': groupId
    }).sort({ createdAt: -1 });

    console.log(`📰 Encontradas ${posts.length} publicaciones para el grupo ${groupId}`);
    return posts;

  } catch (error) {
    console.error('❌ Error en getGroupPosts service:', error);
    throw error;
  }
}

exports.getGroupPosts = async (groupId) => {
  try {
    console.log('🔍 Obteniendo publicaciones del grupo:', groupId);

    // Buscar publicaciones donde target.type = 'group' y target.id = groupId
    const posts = await Publicacion.find({
      'target.type': 'group',
      'target.id': groupId
    }).sort({ createdAt: -1 });

    console.log(`📰 Encontradas ${posts.length} publicaciones para el grupo ${groupId}`);
    return posts;

  } catch (error) {
    console.error('❌ Error en getGroupPosts service:', error);
    throw error;
  }
}
