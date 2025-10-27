const { Schema, model, Types } = require('mongoose');

const mensajeSchema = new Schema({
  conversacion: { type: Types.ObjectId, ref: 'conversaciones', required: true },
  de: { type: Types.ObjectId, ref: 'usuarios', required: true },
  para: { type: Types.ObjectId, ref: 'usuarios' }, // opcional si es grupo
  cuerpo: { type: String, trim: true },
  leido: { type: Boolean, default: false }
}, { timestamps: true });

// Consultas típicas
mensajeSchema.index({ conversacion: 1, createdAt: 1 });
mensajeSchema.index({ de: 1, createdAt: -1 });

module.exports = model('mensajes', mensajeSchema);
