const { Schema, model, Types } = require('mongoose');

const areaSchema = new Schema({
  nombre: { type: String, required: true, trim: true },
  codigo: { type: String, trim: true },
  nivel: { type: String, enum: ['nacional', 'regional', 'departamental', 'municipal'], default: 'nacional' },
  pais: { type: String, trim: true },
  parent: { type: Types.ObjectId, ref: 'areas' },
  admins: [{ type: Types.ObjectId, ref: 'usuarios' }],
  miembrosCount: { type: Number, default: 0 }
}, { timestamps: true });

areaSchema.index({ nombre: 1, pais: 1, nivel: 1 });

module.exports = model('areas', areaSchema);
