const { Schema, model, Types } = require('mongoose');

const amistadSchema = new Schema({
  solicitante: { type: Types.ObjectId, ref: 'usuarios', required: true },
  receptor: { type: Types.ObjectId, ref: 'usuarios', required: true },
  estado: { type: String, enum: ['pendiente', 'aceptada', 'rechazada', 'bloqueada'], default: 'pendiente' },

  // Para bloqueos (quién bloqueó a quién)
  bloqueadoPor: { type: Types.ObjectId, ref: 'usuarios' },

  // Par canónico para unicidad (independiente del orden)
  hashPar: { type: String, required: true, unique: true, trim: true }
}, { timestamps: true });

// Hook: validar y generar par canónico
amistadSchema.pre('validate', function (next) {
  if (String(this.solicitante) === String(this.receptor)) {
    return next(new Error('No puedes crear amistad contigo mismo.'));
  }
  const [a, b] = [String(this.solicitante), String(this.receptor)].sort();
  this.hashPar = `${a}__${b}`;
  next();
});

// Índices de soporte
amistadSchema.index({ solicitante: 1, receptor: 1 });
amistadSchema.index({ estado: 1, updatedAt: -1 });

module.exports = model('amistades', amistadSchema);
