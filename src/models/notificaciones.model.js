const { Schema, model, Types } = require('mongoose');

const notificacionSchema = new Schema({
  usuario: { type: Types.ObjectId, ref: 'usuarios', required: true }, // destinatario
  remitenteId: { type: Types.ObjectId, ref: 'usuarios' }, // quien envía la notificación
  tipo: { type: String, enum: ['amistad', 'grupo', 'iglesia', 'sistema', 'mensaje'], required: true },
  mensaje: { type: String, required: true },
  leido: { type: Boolean, default: false },
  fecha: { type: Date, default: Date.now },
  datos: { type: Object }, // datos extra para frontend (ej: id de amistad, grupo, etc)
}, { timestamps: true });

notificacionSchema.index({ usuario: 1, leido: 1, fecha: -1 });

module.exports = model('notificaciones', notificacionSchema);