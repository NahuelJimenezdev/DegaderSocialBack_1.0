const CarpetasPersonales = require('../models/carpetaspersonales.model');
const { Types } = require('mongoose');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Obtener carpetas del usuario
const obtenerCarpetas = async (req, res) => {
  try {
    const { tipo } = req.query;
    const userId = req.userId;

    const carpetas = await CarpetasPersonales.obtenerCarpetasUsuario(userId, tipo);

    res.json({
      ok: true,
      carpetas,
      total: carpetas.length
    });

  } catch (error) {
    console.error('❌ Error al obtener carpetas:', error);
    res.status(500).json({
      ok: false,
      msg: 'Error interno del servidor',
      error: error.message
    });
  }
};

// Crear nueva carpeta
const crearCarpeta = async (req, res) => {
  try {
    const {
      nombre,
      descripcion,
      tipo,
      privacidad,
      compartirCon,
      area,
      iglesia,
      ministerio,
      visibilidadPorCargo,
      visibilidadPorNivel,
      visibilidadPorMinisterio,
      visibilidadGeografica
    } = req.body;
    const userId = req.userId;

    console.log(`📁 Creando carpeta "${nombre}" para usuario: ${userId}`);

    // Validaciones
    if (!nombre || nombre.trim().length < 3) {
      return res.status(400).json({
        ok: false,
        msg: 'El nombre debe tener al menos 3 caracteres'
      });
    }

    if (!descripcion || descripcion.trim().length < 10) {
      return res.status(400).json({
        ok: false,
        msg: 'La descripción debe tener al menos 10 caracteres'
      });
    }

    // Verificar si ya existe una carpeta con el mismo nombre para este usuario
    const carpetaExistente = await CarpetasPersonales.findOne({
      propietario: userId,
      nombre: nombre.trim(),
      activa: true
    });

    if (carpetaExistente) {
      return res.status(400).json({
        ok: false,
        msg: 'Ya tienes una carpeta con este nombre'
      });
    }

    // Crear carpeta
    const nuevaCarpeta = new CarpetasPersonales({
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      propietario: userId,
      tipo: tipo || 'personal',
      privacidad: privacidad || 'privada',
      area: area ? new Types.ObjectId(area) : undefined,
      iglesia: iglesia ? new Types.ObjectId(iglesia) : undefined,
      ministerio: ministerio ? new Types.ObjectId(ministerio) : undefined
    });

    // Sistema de visibilidad por cargo
    if (visibilidadPorCargo) {
      nuevaCarpeta.visibilidadPorCargo = {
        habilitado: visibilidadPorCargo.habilitado || false,
        cargos: visibilidadPorCargo.cargos || []
      };
    }

    // Sistema de visibilidad por nivel
    if (visibilidadPorNivel) {
      nuevaCarpeta.visibilidadPorNivel = {
        habilitado: visibilidadPorNivel.habilitado || false,
        niveles: visibilidadPorNivel.niveles || []
      };
    }

    // Sistema de visibilidad por ministerio
    if (visibilidadPorMinisterio) {
      nuevaCarpeta.visibilidadPorMinisterio = {
        habilitado: visibilidadPorMinisterio.habilitado || false,
        ministerios: (visibilidadPorMinisterio.ministerios || []).map(id => new Types.ObjectId(id)),
        soloResponsables: visibilidadPorMinisterio.soloResponsables || false
      };
    }

    // Sistema de visibilidad geográfica
    if (visibilidadGeografica) {
      nuevaCarpeta.visibilidadGeografica = {
        habilitado: visibilidadGeografica.habilitado || false,
        pais: visibilidadGeografica.pais || undefined,
        region: visibilidadGeografica.region || undefined,
        municipio: visibilidadGeografica.municipio || undefined,
        barrio: visibilidadGeografica.barrio || undefined
      };
    }

    // Si se especificaron usuarios para compartir
    if (compartirCon && Array.isArray(compartirCon)) {
      nuevaCarpeta.compartidaCon = compartirCon.map(userId => ({
        usuario: new Types.ObjectId(userId),
        permisos: 'lectura'
      }));
    }

    await nuevaCarpeta.save();

    // Poblar los datos antes de enviar la respuesta
    await nuevaCarpeta.populate([
      { path: 'propietario', select: 'primernombreUsuario primerapellidoUsuario correoUsuario' },
      { path: 'compartidaCon.usuario', select: 'primernombreUsuario primerapellidoUsuario correoUsuario' },
      { path: 'area', select: 'nombre nivel pais' },
      { path: 'iglesia', select: 'nombre ubicacion' },
      { path: 'ministerio', select: 'nombre iglesia' },
      { path: 'visibilidadPorMinisterio.ministerios', select: 'nombre iglesia' }
    ]);

    console.log(`✅ Carpeta "${nombre}" creada exitosamente`);

    res.status(201).json({
      ok: true,
      msg: 'Carpeta creada exitosamente',
      carpeta: nuevaCarpeta
    });

  } catch (error) {
    console.error('❌ Error al crear carpeta:', error);
    res.status(500).json({
      ok: false,
      msg: 'Error interno del servidor',
      error: error.message
    });
  }
};

// Obtener carpeta específica
const obtenerCarpeta = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const carpeta = await CarpetasPersonales.findById(id)
      .populate('propietario', 'primernombreUsuario primerapellidoUsuario correoUsuario')
      .populate('compartidaCon.usuario', 'primernombreUsuario primerapellidoUsuario correoUsuario')
      .populate('area', 'nombre nivel')
      .populate('iglesia', 'nombre ubicacion');

    if (!carpeta || !carpeta.activa) {
      return res.status(404).json({
        ok: false,
        msg: 'Carpeta no encontrada'
      });
    }

    // Verificar permisos
    if (!await carpeta.tienePermiso(userId, 'lectura')) {
      return res.status(403).json({
        ok: false,
        msg: 'No tienes permisos para acceder a esta carpeta'
      });
    }

    res.json({
      ok: true,
      carpeta
    });

  } catch (error) {
    console.error('❌ Error al obtener carpeta:', error);
    res.status(500).json({
      ok: false,
      msg: 'Error interno del servidor',
      error: error.message
    });
  }
};

// Actualizar carpeta
const actualizarCarpeta = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, privacidad } = req.body;
    const userId = req.userId;

    console.log(`📁 Actualizando carpeta: ${id} por usuario: ${userId}`);

    const carpeta = await CarpetasPersonales.findById(id);

    if (!carpeta || !carpeta.activa) {
      return res.status(404).json({
        ok: false,
        msg: 'Carpeta no encontrada'
      });
    }

    // Verificar permisos (solo el propietario puede editar)
    if (!await carpeta.tienePermiso(userId, 'admin')) {
      return res.status(403).json({
        ok: false,
        msg: 'No tienes permisos para editar esta carpeta'
      });
    }

    // Actualizar campos
    if (nombre) carpeta.nombre = nombre.trim();
    if (descripcion) carpeta.descripcion = descripcion.trim();
    if (privacidad) carpeta.privacidad = privacidad;

    await carpeta.save();

    console.log(`✅ Carpeta "${carpeta.nombre}" actualizada exitosamente`);

    res.json({
      ok: true,
      msg: 'Carpeta actualizada exitosamente',
      carpeta
    });

  } catch (error) {
    console.error('❌ Error al actualizar carpeta:', error);
    res.status(500).json({
      ok: false,
      msg: 'Error interno del servidor',
      error: error.message
    });
  }
};

// Eliminar carpeta
const eliminarCarpeta = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    console.log(`📁 Eliminando carpeta: ${id} por usuario: ${userId}`);

    const carpeta = await CarpetasPersonales.findById(id);

    if (!carpeta || !carpeta.activa) {
      return res.status(404).json({
        ok: false,
        msg: 'Carpeta no encontrada'
      });
    }

    // Verificar permisos (solo el propietario puede eliminar)
    if (carpeta.propietario.toString() !== userId.toString()) {
      return res.status(403).json({
        ok: false,
        msg: 'No tienes permisos para eliminar esta carpeta'
      });
    }

    // Eliminación lógica
    carpeta.activa = false;
    await carpeta.save();

    console.log(`✅ Carpeta "${carpeta.nombre}" eliminada exitosamente`);

    res.json({
      ok: true,
      msg: 'Carpeta eliminada exitosamente'
    });

  } catch (error) {
    console.error('❌ Error al eliminar carpeta:', error);
    res.status(500).json({
      ok: false,
      msg: 'Error interno del servidor',
      error: error.message
    });
  }
};

// Compartir carpeta
const compartirCarpeta = async (req, res) => {
  try {
    const { id } = req.params;
    const { usuarioId, permisos } = req.body;
    const userId = req.userId;

    console.log(`📁 Compartiendo carpeta: ${id} con usuario: ${usuarioId}`);

    const carpeta = await CarpetasPersonales.findById(id);

    if (!carpeta || !carpeta.activa) {
      return res.status(404).json({
        ok: false,
        msg: 'Carpeta no encontrada'
      });
    }

    // Verificar permisos (solo el propietario puede compartir)
    if (carpeta.propietario.toString() !== userId.toString()) {
      return res.status(403).json({
        ok: false,
        msg: 'No tienes permisos para compartir esta carpeta'
      });
    }

    // Verificar si ya está compartida con este usuario
    const yaCompartida = carpeta.compartidaCon.find(
      item => item.usuario.toString() === usuarioId.toString()
    );

    if (yaCompartida) {
      yaCompartida.permisos = permisos || 'lectura';
    } else {
      carpeta.compartidaCon.push({
        usuario: new Types.ObjectId(usuarioId),
        permisos: permisos || 'lectura'
      });
    }

    await carpeta.save();

    console.log(`✅ Carpeta "${carpeta.nombre}" compartida exitosamente`);

    res.json({
      ok: true,
      msg: 'Carpeta compartida exitosamente',
      carpeta
    });

  } catch (error) {
    console.error('❌ Error al compartir carpeta:', error);
    res.status(500).json({
      ok: false,
      msg: 'Error interno del servidor',
      error: error.message
    });
  }
};

// Subir archivo a carpeta
// Configuración de multer para subida de archivos
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../../uploads/carpetas', req.params.id);
    // Crear directorio si no existe
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, extension);
    cb(null, `${baseName}-${uniqueSuffix}${extension}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  },
  fileFilter: (req, file, cb) => {
    // Permitir la mayoría de tipos de archivos
    const allowedMimes = [
      // Imágenes
      'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
      // Videos
      'video/mp4', 'video/mpeg', 'video/quicktime', 'video/x-msvideo', 'video/x-ms-wmv',
      // Audio
      'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp3',
      // Documentos
      'application/pdf', 'text/plain',
      'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      // Comprimidos
      'application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed'
    ];

    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de archivo no permitido'), false);
    }
  }
});

const subirArchivo = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const carpeta = await CarpetasPersonales.findById(id);
    if (!carpeta || !carpeta.activa) {
      return res.status(404).json({
        ok: false,
        msg: 'Carpeta no encontrada'
      });
    }

    // Verificar permisos de escritura
    if (!await carpeta.tienePermiso(userId, 'escritura')) {
      return res.status(403).json({
        ok: false,
        msg: 'No tienes permisos para subir archivos a esta carpeta'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        ok: false,
        msg: 'No se ha proporcionado ningún archivo'
      });
    }

    // Determinar el tipo de archivo basado en el mimetype
    const determinarTipoArchivo = (mimetype) => {
      if (mimetype.startsWith('image/')) return 'image'
      if (mimetype.startsWith('video/')) return 'video'
      if (mimetype.startsWith('audio/')) return 'audio'
      if (mimetype === 'application/pdf') return 'pdf'
      if (mimetype.includes('word') || mimetype.includes('document')) return 'document'
      if (mimetype.includes('sheet') || mimetype.includes('excel')) return 'spreadsheet'
      if (mimetype.includes('presentation') || mimetype.includes('powerpoint')) return 'presentation'
      if (mimetype === 'text/plain') return 'text'
      if (mimetype.includes('zip') || mimetype.includes('rar') || mimetype.includes('compressed')) return 'archive'
      return 'file'
    }

    // Generar URL accesible del archivo
    const baseUrl = process.env.BASE_URL || 'http://localhost:3001'
    const relativePath = req.file.path.replace(/\\/g, '/').replace(/.*\/uploads\//, '/uploads/')
    const fileUrl = `${baseUrl}${relativePath}`

    // Crear objeto archivo con la información del archivo subido
    const nuevoArchivo = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
      tipo: determinarTipoArchivo(req.file.mimetype),
      url: fileUrl,
      uploadedAt: new Date()
    };

    carpeta.archivos.push(nuevoArchivo);
    carpeta.ultimaActividad = new Date();
    await carpeta.save();

    console.log(`📤 Archivo subido: ${req.file.originalname}`);

    res.status(201).json({
      ok: true,
      msg: 'Archivo subido exitosamente',
      archivo: nuevoArchivo
    });

  } catch (error) {
    console.error('❌ Error al subir archivo:', error);
    res.status(500).json({
      ok: false,
      msg: 'Error interno del servidor',
      error: error.message
    });
  }
};

// Eliminar archivo de carpeta
const eliminarArchivo = async (req, res) => {
  try {
    const { id, archivoId } = req.params;
    const userId = req.userId;

    const carpeta = await CarpetasPersonales.findById(id);
    if (!carpeta || !carpeta.activa) {
      return res.status(404).json({
        ok: false,
        msg: 'Carpeta no encontrada'
      });
    }

    // Verificar permisos de escritura
    if (!carpeta.tienePermiso(userId, 'escritura')) {
      return res.status(403).json({
        ok: false,
        msg: 'No tienes permisos para eliminar archivos de esta carpeta'
      });
    }

    // Buscar y eliminar el archivo
    const archivoIndex = carpeta.archivos.findIndex(
      archivo => archivo._id.toString() === archivoId
    );

    if (archivoIndex === -1) {
      return res.status(404).json({
        ok: false,
        msg: 'Archivo no encontrado'
      });
    }

    carpeta.archivos.splice(archivoIndex, 1);
    carpeta.ultimaActividad = new Date();
    await carpeta.save();

    res.json({
      ok: true,
      msg: 'Archivo eliminado exitosamente'
    });

  } catch (error) {
    console.error('❌ Error al eliminar archivo:', error);
    res.status(500).json({
      ok: false,
      msg: 'Error interno del servidor',
      error: error.message
    });
  }
};

module.exports = {
  obtenerCarpetas,
  crearCarpeta,
  obtenerCarpeta,
  actualizarCarpeta,
  eliminarCarpeta,
  compartirCarpeta,
  subirArchivo,
  eliminarArchivo,
  uploadMiddleware: upload.single('archivo')
};