const { Router } = require('express');
const { verifyToken } = require('../middlewares/auth');
const {
  obtenerCarpetas,
  crearCarpeta,
  obtenerCarpeta,
  actualizarCarpeta,
  eliminarCarpeta,
  compartirCarpeta,
  subirArchivo,
  eliminarArchivo,
  uploadMiddleware
} = require('../controllers/carpetas.controller');

const router = Router();

// Todas las rutas requieren autenticación
router.use(verifyToken);

// GET /api/carpetas - Obtener carpetas del usuario
router.get('/', obtenerCarpetas);

// POST /api/carpetas - Crear nueva carpeta
router.post('/', crearCarpeta);

// GET /api/carpetas/:id - Obtener carpeta específica
router.get('/:id', obtenerCarpeta);

// PUT /api/carpetas/:id - Actualizar carpeta
router.put('/:id', actualizarCarpeta);

// DELETE /api/carpetas/:id - Eliminar carpeta
router.delete('/:id', eliminarCarpeta);

// POST /api/carpetas/:id/compartir - Compartir carpeta
router.post('/:id/compartir', compartirCarpeta);

// POST /api/carpetas/:id/archivos - Subir archivo a carpeta
router.post('/:id/archivos', uploadMiddleware, subirArchivo);

// DELETE /api/carpetas/:id/archivos/:archivoId - Eliminar archivo de carpeta
router.delete('/:id/archivos/:archivoId', eliminarArchivo);

module.exports = router;