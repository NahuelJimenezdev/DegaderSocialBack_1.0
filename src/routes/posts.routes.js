const { Router } = require('express');
const ctrl = require('../controllers/posts.controller');
// const auth = require('../middlewares/auth');

const r = Router();
r.post('/', /*auth,*/ ctrl.createPost);                            // POST /api/publicaciones
r.get('/feed/:userId', /*auth,*/ ctrl.getFeed);                    // GET  /api/publicaciones/feed/:userId - Publicaciones del usuario y sus amigos
r.get('/by-user/:userId', /*auth,*/ ctrl.listByUser);              // GET  /api/publicaciones/by-user/:userId
r.get('/usuario/:userId', /*auth,*/ ctrl.listByUser);              // GET  /api/publicaciones/usuario/:userId
r.get('/group/:groupId', /*auth,*/ ctrl.getGroupPosts);            // GET  /api/publicaciones/group/:groupId - Publicaciones del grupo
r.post('/:postId/comentarios', /*auth,*/ ctrl.addComment);         // POST /api/publicaciones/:postId/comentarios
r.post('/:postId/comentarios/:commentId/respuestas', /*auth,*/ ctrl.addReply); // POST /api/publicaciones/:postId/comentarios/:commentId/respuestas
r.post('/:postId/comentarios/:commentId/like', /*auth,*/ ctrl.toggleCommentLike); // POST /api/publicaciones/:postId/comentarios/:commentId/like
r.post('/:postId/comentarios/:commentId/respuestas/:replyId/like', /*auth,*/ ctrl.toggleReplyLike); // POST /api/publicaciones/:postId/comentarios/:commentId/respuestas/:replyId/like
r.post('/:postId/like', /*auth,*/ ctrl.togglePostLike); // POST /api/publicaciones/:postId/like
module.exports = r;
