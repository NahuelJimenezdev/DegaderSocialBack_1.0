const { Schema, model, Types } = require('mongoose');

const conversacionSchema = new Schema({
  tipo: { type: String, enum: ['dm', 'grupo'], default: 'dm' },
  miembros: [{ type: Types.ObjectId, ref: 'usuarios', required: true }],

  // Para grupo
  titulo: { type: String, trim: true },

  // Para vistas rápidas (último mensaje)
  ultimoMensaje: { type: Types.ObjectId, ref: 'mensajes' },

  // Contadores de no leídos por usuario
  mensajesNoLeidosPorUsuario: [{
    usuario: { type: Types.ObjectId, ref: 'usuarios' },
    count: { type: Number, default: 0 }
  }],

  // Campo auxiliar para unicidad en DM (par canónico)
  hashPar: { type: String, trim: true }
}, { timestamps: true });

// Índices
conversacionSchema.index({ miembros: 1 });
conversacionSchema.index({ updatedAt: -1 });

// Unicidad sólo para DM de 2 miembros (par ordenado)
conversacionSchema.index(
  { hashPar: 1 },
  { unique: true, partialFilterExpression: { tipo: 'dm' } }
);

// Hook: construir hashPar para DM de 2 miembros
conversacionSchema.pre('validate', function (next) {
  if (this.tipo === 'dm' && Array.isArray(this.miembros) && this.miembros.length === 2) {
    const [a, b] = this.miembros.map(id => String(id)).sort();
    this.hashPar = `${a}__${b}`;
  } else {
    this.hashPar = undefined;
  }
  next();
});

module.exports = model('conversaciones', conversacionSchema);
