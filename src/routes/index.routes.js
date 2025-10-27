// routes/index.routes.js
const { Router } = require('express');

const users = require('./users.routes');
const posts = require('./posts.routes');
const auth = require('./auth.routes');
const amistades = require('./amistades.routes');
const conversaciones = require('./conversaciones.routes');


const notificaciones = require('./notificaciones.routes');
const areas = require('./areas.routes');
const search = require('./search.routes');
const eventos = require('./eventos.routes');
const groupfolders = require('./groupfolders.routes');
const grupos = require('./grupos.routes');
const resources = require('./resources.routes');
const internalmails = require('./internalmails.routes');
const carpetas = require('./carpetas.routes');
const { verifyToken } = require('../middlewares/auth');

const api = Router();
api.use('/auth', auth);  // Rutas de autenticación
api.use('/usuarios', users);  // Estandarizado a español
api.use('/publicaciones', posts);  // Estandarizado a español
api.use('/amistades', amistades); // Rutas de amistad
api.use('/notificaciones', notificaciones); // Rutas de notificaciones
api.use('/conversaciones', conversaciones); // Rutas de mensajería / conversaciones
// Nuevas rutas de funcionalidad institucional
api.use('/areas', verifyToken, areas);
api.use('/buscar', verifyToken, search);
api.use('/eventos', eventos); // registro a eventos puede ser público; creación protegida a nivel de ruta
api.use('/group-folders', verifyToken, groupfolders);
api.use('/grupos', grupos);
api.use('/resources', verifyToken, resources);
api.use('/secretaria', verifyToken, internalmails);
api.use('/carpetas', carpetas); // Carpetas personales (auth incluida en el router)

api.get('/', (req, res) => res.json({ ok: true, name: 'API Degader Social' }));
module.exports = api;
