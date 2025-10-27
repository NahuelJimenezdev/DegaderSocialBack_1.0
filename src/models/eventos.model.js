const { Schema, model, Types } = require('mongoose');

const eventoSchema = new Schema({
  titulo: { type: String, required: true, trim: true },
  descripcion: { type: String, trim: true },
  startAt: { type: Date, required: true },
  endAt: { type: Date },
  location: { type: String, trim: true },
  streamingUrl: { type: String, trim: true },
  createdBy: { type: Types.ObjectId, ref: 'usuarios' },
  target: { type: String, enum: ['iglesia', 'area', 'public'], default: 'iglesia' },
  targetId: { type: Types.ObjectId },
  asistentes: [{ type: Types.ObjectId, ref: 'usuarios' }]
}, { timestamps: true });

eventoSchema.index({ target: 1, targetId: 1, startAt: 1 });

module.exports = model('eventos', eventoSchema);
