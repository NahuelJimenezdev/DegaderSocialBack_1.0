const postsService = require('../services/posts.service');

exports.createPost = async (req, res) => {
  try {
    console.log('🔔 createPost recibido en controller:', { bodySummary: { text: req.body.text?.slice?.(0, 120), images: (req.body.images || []).length, videos: (req.body.videos || []).length } })
    const post = await postsService.create({
      authorId: req.body.authorId,
      text: req.body.text,
      imageUrl: req.body.imageUrl || '',
      videoUrl: req.body.videoUrl || '',
      images: req.body.images || [],
      videos: req.body.videos || [],
      target: req.body.target
    });
    res.status(201).json(post);
  } catch (e) {
    console.error('❌ Error en controller.createPost:', e)
    res.status(500).json({ message: e.message });
  }
};

exports.listByUser = async (req, res) => {
  try {
    const posts = await postsService.listByUser(req.params.userId);
    res.json(posts);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

exports.addComment = async (req, res) => {
  try {
    console.log('💬 Recibiendo comentario:', {
      postId: req.params.postId,
      body: req.body
    });

    const updated = await postsService.addComment({
      postId: req.params.postId,
      authorId: req.body.authorId,
      text: req.body.text,
      images: req.body.images || [],
      videos: req.body.videos || []
    });

    console.log('✅ Comentario agregado, post actualizado:', updated ? 'Sí' : 'No');
    res.json(updated);
  } catch (e) {
    console.error('❌ Error en addComment:', e);
    res.status(500).json({ message: e.message });
  }
};

exports.addReply = async (req, res) => {
  try {
    console.log('🔄 Recibiendo respuesta:', {
      postId: req.params.postId,
      commentId: req.params.commentId,
      body: req.body
    });

    const updated = await postsService.addReply({
      postId: req.params.postId,
      commentId: req.params.commentId,
      authorId: req.body.authorId,
      text: req.body.text,
      images: req.body.images || [],
      videos: req.body.videos || []
    });

    console.log('✅ Respuesta agregada, post actualizado:', updated ? 'Sí' : 'No');
    res.json(updated);
  } catch (e) {
    console.error('❌ Error en addReply:', e);
    res.status(500).json({ message: e.message });
  }
};

exports.toggleCommentLike = async (req, res) => {
  try {
    const updated = await postsService.toggleCommentLike({
      postId: req.params.postId,
      commentId: req.params.commentId,
      userId: req.body.userId
    });
    console.log('🔔 Controller: toggleCommentLike responderá con post id:', updated?._id)
    res.json(updated);
  } catch (e) {
    console.error('❌ Error en toggleCommentLike:', e);
    res.status(500).json({ message: e.message });
  }
}

exports.toggleReplyLike = async (req, res) => {
  try {
    const updated = await postsService.toggleReplyLike({
      postId: req.params.postId,
      commentId: req.params.commentId,
      replyId: req.params.replyId,
      userId: req.body.userId
    });
    console.log('🔔 Controller: toggleReplyLike responderá con post id:', updated?._id)
    res.json(updated);
  } catch (e) {
    console.error('❌ Error en toggleReplyLike:', e);
    res.status(500).json({ message: e.message });
  }
}

exports.togglePostLike = async (req, res) => {
  try {
    const updated = await postsService.togglePostLike({
      postId: req.params.postId,
      userId: req.body.userId
    })
    res.json(updated)
  } catch (e) {
    console.error('❌ Error en togglePostLike:', e)
    res.status(500).json({ message: e.message })
  }
}

// Nuevo controlador para obtener el feed del usuario (sus publicaciones + las de sus amigos)
exports.getFeed = async (req, res) => {
  try {
    console.log('📰 Obteniendo feed para usuario:', req.params.userId);

    const feed = await postsService.getFeed(req.params.userId);

    console.log(`✅ Feed obtenido: ${feed.length} publicaciones`);
    res.json(feed);
  } catch (e) {
    console.error('❌ Error en getFeed:', e);
    res.status(500).json({ message: e.message });
  }
}

exports.getGroupPosts = async (req, res) => {
  try {
    console.log('📰 Obteniendo publicaciones del grupo:', req.params.groupId);

    const posts = await postsService.getGroupPosts(req.params.groupId);

    console.log(`✅ Publicaciones del grupo obtenidas: ${posts.length} publicaciones`);
    res.json(posts);
  } catch (e) {
    console.error('❌ Error en getGroupPosts:', e);
    res.status(500).json({ message: e.message });
  }
}