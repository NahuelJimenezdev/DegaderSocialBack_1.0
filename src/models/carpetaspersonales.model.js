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
  ministerio: { type: Types.ObjectId, ref: 'ministerios' },

  // Sistema de visibilidad por cargos/roles
  visibilidadPorCargo: {
    habilitado: { type: Boolean, default: false },
    cargos: [{
      type: String,
      enum: [
        "Founder", "admin", "Desarrollador",
        "Director Nacional", "Director Regional", "Director Municipal", "Organizador Barrio",
        "Director", "Subdirector", "Encargado", "Profesional", "Miembro", "visitante"
      ]
    }]
  },

  // Visibilidad por nivel jer\u00e1rquico
  visibilidadPorNivel: {
    habilitado: { type: Boolean, default: false },
    niveles: [{
      type: String,
      enum: ["nacional", "regional", "departamental", "municipal", "barrio", "local"]
    }]
  },

  // Visibilidad por ministerio (para carpetas ministeriales)
  visibilidadPorMinisterio: {
    habilitado: { type: Boolean, default: false },
    ministerios: [{ type: Types.ObjectId, ref: 'ministerios' }],
    soloResponsables: { type: Boolean, default: false } // Si true, solo responsables del ministerio
  },

  // Visibilidad geogr\u00e1fica
  visibilidadGeografica: {
    habilitado: { type: Boolean, default: false },
    pais: { type: String, trim: true },
    region: { type: String, trim: true },
    municipio: { type: String, trim: true },
    barrio: { type: String, trim: true }
  },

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
  const Ministerio = require('./ministerios.model');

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

  if (compartido) {
    // Verificar permisos específicos si está compartida explícitamente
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
  }

  // Si no está explicitamente compartida, verificar visibilidad automática
  if (accion === 'lectura') {
    try {
      const user = await Usuario.findById(userId).populate('ministeriosIglesia');
      if (!user) return false;

      // 1. Verificar visibilidad por cargo
      if (this.visibilidadPorCargo?.habilitado && this.visibilidadPorCargo?.cargos?.length > 0) {
        if (this.visibilidadPorCargo.cargos.includes(user.rolUsuario)) {
          return true;
        }
      }

      // 2. Verificar visibilidad por nivel jerárquico
      if (this.visibilidadPorNivel?.habilitado && this.visibilidadPorNivel?.niveles?.length > 0) {
        const userNivel = user.estructuraOrganizacional?.nivelJerarquico;
        if (userNivel && this.visibilidadPorNivel.niveles.includes(userNivel)) {
          return true;
        }
      }

      // 3. Verificar visibilidad por ministerio
      if (this.visibilidadPorMinisterio?.habilitado && this.visibilidadPorMinisterio?.ministerios?.length > 0) {
        const userMinisterioIds = (user.ministeriosIglesia || []).map(m =>
          m._id ? m._id.toString() : m.toString()
        );

        for (const ministerioId of this.visibilidadPorMinisterio.ministerios) {
          const ministerioIdStr = ministerioId.toString();

          if (userMinisterioIds.includes(ministerioIdStr)) {
            // Si solo responsables, verificar que sea responsable
            if (this.visibilidadPorMinisterio.soloResponsables) {
              const ministerio = await Ministerio.findById(ministerioId);
              const esResponsable = ministerio?.responsables?.some(r =>
                (r._id ? r._id.toString() : r.toString()) === userId.toString()
              );
              if (esResponsable) return true;
            } else {
              return true;
            }
          }
        }
      }

      // 4. Verificar visibilidad geográfica
      if (this.visibilidadGeografica?.habilitado) {
        const userGeo = user.estructuraOrganizacional?.areaResponsabilidad;
        const carpetaGeo = this.visibilidadGeografica;

        let coincidencias = 0;
        let criterios = 0;

        if (carpetaGeo.pais) {
          criterios++;
          if (userGeo?.pais === carpetaGeo.pais) coincidencias++;
        }
        if (carpetaGeo.region) {
          criterios++;
          if (userGeo?.region === carpetaGeo.region) coincidencias++;
        }
        if (carpetaGeo.municipio) {
          criterios++;
          if (userGeo?.municipio === carpetaGeo.municipio) coincidencias++;
        }
        if (carpetaGeo.barrio) {
          criterios++;
          if (userGeo?.barrio === carpetaGeo.barrio) coincidencias++;
        }

        // Si coinciden todos los criterios definidos
        if (criterios > 0 && coincidencias === criterios) {
          return true;
        }
      }

      // 5. Verificar iglesia (legacy)
      const carpetaIglesia = (this.iglesia !== undefined && this.iglesia !== null) ? this.iglesia : (this._doc ? this._doc.iglesia : (typeof this.get === 'function' ? this.get('iglesia') : undefined))
      if (carpetaIglesia && user?.iglesia) {
        const a = String(carpetaIglesia)
        const b = String(user.iglesia)
        if (a === b || a.includes(b) || b.includes(a)) return true
      }

      // 6. Verificar area (legacy)
      const carpetaArea = (this.area !== undefined && this.area !== null) ? this.area : (this._doc ? this._doc.area : (typeof this.get === 'function' ? this.get('area') : undefined))
      if (carpetaArea) {
        if (user?.area && String(user.area) === String(carpetaArea)) {
          return true
        }
        const userPais = user?.estructuraOrganizacional?.areaResponsabilidad?.pais
        if (userPais && carpetaArea) {
          const areaDoc = await Area.findById(carpetaArea)
          if (areaDoc && areaDoc.pais === userPais) return true
        }
      }
    } catch (e) {
      console.error('Error verificando permisos:', e);
    }
  }

  return false;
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