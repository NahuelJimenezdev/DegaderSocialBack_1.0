const { Schema, model, Types } = require('mongoose');
const Usuario = require('./usuarios.model');
const Area = require('./areas.model');

const fileSchema = new Schema({
  filename: { type: String, required: true },
  originalName: { type: String, required: true },
  size: { type: Number, required: true },
  mimetype: { type: String, required: true },
  tipo: { type: String, required: true }, // image, video, audio, pdf, document, spreadsheet, presentation, text, archive, file
  url: { type: String, required: true },
  uploadedAt: { type: Date, default: Date.now }
});

const carpetasPersonalesSchema = new Schema({
  nombre: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50
  },
  descripcion: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  propietario: {
    type: Types.ObjectId,
    ref: 'usuarios',
    required: true
  },
  tipo: {
    type: String,
    enum: ['personal', 'grupal', 'institucional'],
    default: 'personal'
  },
  privacidad: {
    type: String,
    enum: ['privada', 'grupo', 'institucional'],
    default: 'privada'
  },
  archivos: [fileSchema],
  compartidaCon: [{
    usuario: { type: Types.ObjectId, ref: 'usuarios' },
    permisos: {
      type: String,
      enum: ['lectura', 'escritura', 'admin'],
      default: 'lectura'
    },
    fechaCompartido: { type: Date, default: Date.now }
  }],
  // Para carpetas grupales/institucionales
  area: { type: Types.ObjectId, ref: 'areas' },
  iglesia: { type: Types.ObjectId, ref: 'iglesias' },
  // Metadatos
  tamaño: { type: Number, default: 0 }, // en bytes
  ultimaActividad: { type: Date, default: Date.now },
  activa: { type: Boolean, default: true }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual para contar archivos
carpetasPersonalesSchema.virtual('cantidadArchivos').get(function () {
  return this.archivos ? this.archivos.length : 0;
});

// Virtual para formatear fecha
carpetasPersonalesSchema.virtual('fechaCreacionFormateada').get(function () {
  return this.createdAt.toLocaleDateString('es-ES');
});

// Índices para optimización
carpetasPersonalesSchema.index({ propietario: 1, tipo: 1 });
carpetasPersonalesSchema.index({ area: 1, tipo: 1 });
carpetasPersonalesSchema.index({ iglesia: 1, tipo: 1 });
carpetasPersonalesSchema.index({ nombre: 'text', descripcion: 'text' });

// Middleware para actualizar ultimaActividad
carpetasPersonalesSchema.pre('save', function (next) {
  if (this.isModified() && !this.isModified('ultimaActividad')) {
    this.ultimaActividad = new Date();
  }
  next();
});

// Método para verificar permisos
carpetasPersonalesSchema.methods.tienePermiso = async function (userId, accion = 'lectura') {
  // Obtener el ID del propietario (puede ser ObjectId, string o objeto poblado)
  let propietarioId = null
  if (!this.propietario) propietarioId = null
  else if (this.propietario._id) propietarioId = this.propietario._id.toString()
  else propietarioId = this.propietario.toString()

  // El propietario siempre tiene todos los permisos
  if (propietarioId === userId.toString()) {
    return true;
  }

  // Verificar si está en compartidaCon
  const compartido = Array.isArray(this.compartidaCon) ? this.compartidaCon.find(item => {
    if (!item || !item.usuario) return false
    const usuarioCompartidoId = item.usuario._id ? item.usuario._id.toString() : item.usuario.toString();
    return usuarioCompartidoId === userId.toString();
  }) : undefined;

  if (!compartido) {
    // Si no está explicitamente compartida, permitir lectura automática
    // si la carpeta es grupal/institucional y el usuario pertenece al area/iglesia
    // Intentaremos cargar información del usuario de forma segura
    if (accion === 'lectura') {
      try {
        const user = await Usuario.findById(userId)
        // Verificar iglesia de forma segura: preferir this.iglesia, luego _doc, luego this.get
        const carpetaIglesia = (this.iglesia !== undefined && this.iglesia !== null) ? this.iglesia : (this._doc ? this._doc.iglesia : (typeof this.get === 'function' ? this.get('iglesia') : undefined))
        if (carpetaIglesia && user?.iglesia) {
          const a = String(carpetaIglesia)
          const b = String(user.iglesia)
          if (a === b || a.includes(b) || b.includes(a)) return true
        }
        // Verificar area: si el usuario tiene campo area o estructuraOrganizacional
        const carpetaArea = (this.area !== undefined && this.area !== null) ? this.area : (this._doc ? this._doc.area : (typeof this.get === 'function' ? this.get('area') : undefined))
        if (carpetaArea) {
          if (user?.area && String(user.area) === String(carpetaArea)) {
            return true
          }
          // Si usuario tiene estructuraOrganizacional.areaResponsabilidad.pais, intentar igualar por pais
          const userPais = user?.estructuraOrganizacional?.areaResponsabilidad?.pais
          if (userPais && carpetaArea) {
            const areaDoc = await Area.findById(carpetaArea)
            if (areaDoc && areaDoc.pais === userPais) return true
          }
        }
      } catch (e) {
        // ignorar errores y continuar al retorno false
      }
    }
    return false;
  }

  // Verificar permisos específicos
  switch (accion) {
    case 'lectura':
      return ['lectura', 'escritura', 'admin'].includes(compartido.permisos);
    case 'escritura':
      return ['escritura', 'admin'].includes(compartido.permisos);
    case 'admin':
      return compartido.permisos === 'admin';
    default:
      return false;
  }
};

// Método estático para buscar carpetas del usuario
carpetasPersonalesSchema.statics.obtenerCarpetasUsuario = async function (userId, tipo = null) {
  // Intentar obtener datos del usuario para expandir la búsqueda por iglesia/area
  let user = null
  try {
    user = await Usuario.findById(userId)
  } catch (e) {
    // si falla la consulta, continuamos con la búsqueda básica
    user = null
  }

  const orConditions = [
    { propietario: userId },
    { 'compartidaCon.usuario': userId }
  ]

  // Si tenemos info del usuario, incluir coincidencias por iglesia
  if (user) {
    if (user.iglesia) {
      orConditions.push({ iglesia: user.iglesia })
    }

    // Intentar mapear por area: si el usuario tiene un ref directo a area
    if (user.area) {
      orConditions.push({ area: user.area })
    } else if (user.estructuraOrganizacional && user.estructuraOrganizacional.areaResponsabilidad && user.estructuraOrganizacional.areaResponsabilidad.pais) {
      // Si solo tenemos un campo geográfico (pais), incluir carpetas cuya area.pais coincida
      try {
        const areasMatched = await Area.find({ pais: user.estructuraOrganizacional.areaResponsabilidad.pais }).select('_id')
        if (areasMatched && areasMatched.length) {
          const ids = areasMatched.map(a => a._id)
          orConditions.push({ area: { $in: ids } })
        }
      } catch (e) {
        // ignorar errores en la búsqueda de areas
      }
    }
  }

  const query = { $or: orConditions, activa: true }

  if (tipo) query.tipo = tipo;

  return this.find(query)
    .populate('propietario', 'primernombreUsuario primerapellidoUsuario correoUsuario')
    .populate('compartidaCon.usuario', 'primernombreUsuario primerapellidoUsuario correoUsuario')
    .populate('area', 'nombre nivel pais')
    .populate('iglesia', 'nombre ubicacion')
    .sort({ ultimaActividad: -1 });
};

module.exports = model('carpetaspersonales', carpetasPersonalesSchema);