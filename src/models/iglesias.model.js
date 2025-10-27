const { Schema, model, Types } = require('mongoose');

const iglesiaSchema = new Schema({
  nombre: { type: String, required: true, trim: true },
  denominacion: { type: String, trim: true },
  paisCode: { type: String, trim: true },   // ISO-3166-1 alpha-2
  region: { type: String, trim: true },   // provincia/estado/departamento
  ciudad: { type: String, trim: true },
  direccion: { type: String, trim: true },

  // Pastores referenciados (coherente con usuarios)
  pastores: [{ type: Types.ObjectId, ref: 'usuarios' }],

  // Cache opcional (útil para listados rápidos sin populate)
  pastoresNombresCache: [{ type: String, trim: true }]
}, { timestamps: true });

// Evitar duplicados por localidad + nombre
iglesiaSchema.index({ nombre: 1, ciudad: 1, region: 1, paisCode: 1 }, { unique: true });

module.exports = model('iglesias', iglesiaSchema);
