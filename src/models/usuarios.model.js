// models/usuarios.model.js
const { Schema, model } = require('mongoose');

// -------- Subesquemas --------
const PermisosSchema = new Schema({
  crearEventos: { type: Boolean, default: false },
  aprobarEventos: { type: Boolean, default: false },
  gestionarUsuarios: { type: Boolean, default: false },
  gestionarMinisterios: { type: Boolean, default: false },
  accederReportes: { type: Boolean, default: false },
  moderarContenido: { type: Boolean, default: false },
}, { _id: false });

const EstructuraOrgSchema = new Schema({
  nivelJerarquico: {
    type: String,
    enum: ["nacional", "regional", "departamental", "municipal", "barrio", "local"],
    default: "local"
  },
  areaResponsabilidad: {
    pais: { type: String, trim: true },   // ISO-3166-1 alpha-2 recomendado: AR, CO, PY…
    region: { type: String, trim: true },   // provincia/estado/departamento
    municipio: { type: String, trim: true },
    barrio: { type: String, trim: true }
  },
  permisos: { type: PermisosSchema, default: () => ({}) }
}, { _id: false });

const ContactoSchema = new Schema({
  celular: { type: String, trim: true },   // con indicativo
  paisCode: { type: String, trim: true, default: "AR" }, // ej: 'AR','CO'
  subdivision: { type: String, trim: true },   // provincia/estado
  ciudad: { type: String, trim: true },
  direccion: { type: String, trim: true }
}, { _id: false });

const PerfilSchema = new Schema({
  perfilUsuario: { type: String, default: "" },  // URL de imagen de perfil (ej: /uploads/avatars/usuario123.jpg)
  bannerUrl: { type: String, default: "" },      // URL de imagen de banner (ej: /uploads/banners/usuario123.jpg)
  biografia: { type: String, maxlength: 300 }
}, { _id: false });

const MinisterioSchema = new Schema({
  pastor: { type: String, trim: true },
  iglesiaNombre: { type: String, trim: true },
  denominacion: { type: String, trim: true },
  direccionMinisterio: { type: String, trim: true }, // área/ministerio
  rolMinisterio: { type: String, trim: true }  // puesto/rol
}, { _id: false });

const PrivacidadSchema = new Schema({
  ocultarTelefono: { type: Boolean, default: false },
  ocultarCorreo: { type: Boolean, default: false },
  ocultarFechaNacimiento: { type: Boolean, default: false },
  ocultarMinisterio: { type: Boolean, default: false }
}, { _id: false });

const StatsSchema = new Schema({
  eventos: { type: Number, default: 0 },
  publicaciones: { type: Number, default: 0 },
  amigos: { type: Number, default: 0 }
}, { _id: false });

const NotificacionSchema = new Schema({
  mensaje: { type: String },
  leido: { type: Boolean, default: false },
  fecha: { type: Date, default: Date.now }
}, { _id: true });

// -------- Esquema principal --------
const usuarioSchema = new Schema({
  // Identidad
  primernombreUsuario: { type: String, required: true, trim: true },
  segundonombreUsuario: { type: String, trim: true },
  primerapellidoUsuario: { type: String, required: true, trim: true },
  segundoapellidoUsuario: { type: String, trim: true },
  correoUsuario: { type: String, required: true, unique: true, lowercase: true, trim: true },
  contraseniaUsuario: { type: String, required: true },
  fechaNacimientoUsuario: { type: Date, required: true },

  // Rol jerárquico FHS&L
  rolUsuario: {
    type: String,
    enum: [
      "Founder", "admin", "Desarrollador",
      "Director Nacional", "Director Regional", "Director Municipal", "Organizador Barrio",
      "Director", "Subdirector", "Encargado", "Profesional", "Miembro", "visitante"
    ],
    default: "Miembro"
  },

  // Organización geográfica y estructura (no duplicamos nivel/jerarquía en otros campos)
  estructuraOrganizacional: { type: EstructuraOrgSchema, default: () => ({}) },

  // Relación eclesial (referencia + nombre en ministerio para mostrar)
  iglesia: { type: Schema.Types.ObjectId, ref: "iglesias" },
  ministeriosIglesia: [{ type: Schema.Types.ObjectId, ref: "ministerios" }],

  // Contacto y ubicación
  contacto: { type: ContactoSchema, default: () => ({}) },

  // Perfil (usa perfilUsuario como imagen)
  perfil: { type: PerfilSchema, default: () => ({}) },

  // Ministerio (conserva todos los campos)
  ministerio: { type: MinisterioSchema, default: () => ({}) },

  // Privacidad
  privacidad: { type: PrivacidadSchema, default: () => ({}) },

  // Estado/actividad (dejamos uno solo de jerarquía; removemos duplicados)
  estadoUsuario: { type: String, enum: ["activo", "inactivo", "pendiente"], default: "pendiente" },
  fechaRegistro: { type: Date, default: Date.now },
  ultimaConexion: { type: Date, default: Date.now },
  version: { type: Number, default: 0 },

  // Social
  amigos: [{ type: Schema.Types.ObjectId, ref: "usuarios" }],
  solicitudesPendientes: [{ type: Schema.Types.ObjectId, ref: "usuarios" }],
  solicitudesEnviadas: [{ type: Schema.Types.ObjectId, ref: "usuarios" }],
  starredMessages: [{ type: Schema.Types.ObjectId, ref: "groupmessages" }],
  grupos: [{ type: Schema.Types.ObjectId, ref: "grupos" }],

  // Stats
  stats: { type: StatsSchema, default: () => ({}) },

  // Extras
  idCarrito: { type: String, trim: true },
  idFavoritos: { type: String, trim: true },

  // Notificaciones
  notificaciones: [NotificacionSchema]

}, { timestamps: true });

// -------- Índices útiles --------
usuarioSchema.index({ primernombreUsuario: 1 });
usuarioSchema.index({ primerapellidoUsuario: 1 });
usuarioSchema.index({ 'contacto.ciudad': 1 });
usuarioSchema.index({ 'estructuraOrganizacional.areaResponsabilidad.pais': 1 });
// correoUsuario ya tiene `unique: true` en la definición del campo; evitar doble índice

// -------- Serialización segura --------
usuarioSchema.methods.toJSON = function () {
  const { contraseniaUsuario, ...usuario } = this.toObject();
  return usuario;
};

module.exports = model("usuarios", usuarioSchema, "usuarios");
