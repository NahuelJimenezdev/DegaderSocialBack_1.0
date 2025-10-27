const { Schema, model, Types } = require('mongoose');

const miembroMinisterioSchema = new Schema({
  usuario: { type: Types.ObjectId, ref: 'usuarios', required: true },
  rol: { type: String, trim: true, default: 'miembro' }, // lider, coordinador, músico, etc.
  activo: { type: Boolean, default: true },
  desde: { type: Date, default: Date.now }
}, { _id: false });

const ministerioSchema = new Schema({
  iglesia: { type: Types.ObjectId, ref: 'iglesias', required: true },
  nombre: {
    type: String,
    enum: [
      "musica", "caballeros", "damas", "escuela_dominical", "evangelismo", "limpieza",
      "cocina", "medios", "juventud", "intercesion", "consejeria", "visitacion", "seguridad", "otro"
    ],
    required: true
  },
  activo: { type: Boolean, default: true },

  // Nuevo: responsables + miembros
  responsables: [{ type: Types.ObjectId, ref: 'usuarios' }],     // líderes principales
  miembros: [miembroMinisterioSchema]
}, { timestamps: true });

ministerioSchema.index({ iglesia: 1, nombre: 1 }, { unique: true }); // un ministerio por iglesia por nombre
ministerioSchema.index({ 'miembros.usuario': 1 });

module.exports = model('ministerios', ministerioSchema);
