// models/publicaciones.model.js
const { Schema, model, Types } = require('mongoose');

// --- Subesquema de comentarios ---
const comentarioSchema = new Schema({
  author: {
    _id: { type: Types.ObjectId, ref: 'usuarios', required: true },
    name: { type: String, required: true, trim: true },
    avatar: { type: String, default: '' } // guarda snapshot de perfil.perfilUsuario
  },
  text: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
  images: [{
    url: { type: String, required: true, trim: true },
    alt: { type: String, default: '', trim: true }
  }],
  videos: [{
    url: { type: String, required: true, trim: true },
    thumbnail: { type: String, default: '', trim: true },
    title: { type: String, default: '', trim: true }
  }],
  replies: [{
    author: {
      _id: { type: Types.ObjectId, ref: 'usuarios', required: true },
      name: { type: String, required: true, trim: true },
      avatar: { type: String, default: '' }
    },
    text: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now }
    ,
    images: [{
      url: { type: String, required: true, trim: true },
      alt: { type: String, default: '', trim: true }
    }],
    videos: [{
      url: { type: String, required: true, trim: true },
      thumbnail: { type: String, default: '', trim: true },
      title: { type: String, default: '', trim: true }
    }],
    likes: { type: Number, default: 0 },
    likedBy: [{ type: Types.ObjectId, ref: 'usuarios' }]
  }]
  ,
  likes: { type: Number, default: 0 },
  likedBy: [{ type: Types.ObjectId, ref: 'usuarios' }]
}, { _id: true });

// --- Esquema de publicaciones ---
const publicacionSchema = new Schema({
  author: {
    _id: { type: Types.ObjectId, ref: 'usuarios', required: true },
    name: { type: String, required: true, trim: true },
    avatar: { type: String, default: '' } // snapshot de perfil.perfilUsuario
  },
  text: { type: String, trim: true },
  imageUrl: { type: String, trim: true }, // Mantener compatibilidad hacia atrás
  videoUrl: { type: String, trim: true }, // Mantener compatibilidad hacia atrás
  images: [{
    url: { type: String, required: true, trim: true },
    alt: { type: String, default: '', trim: true }
  }], // Array de múltiples imágenes
  videos: [{
    url: { type: String, required: true, trim: true },
    thumbnail: { type: String, default: '', trim: true },
    title: { type: String, default: '', trim: true }
  }], // Array de múltiples videos
  // Nuevo: destino y reglas de visibilidad para soportar iglesias/áreas/publicados oficiales
  target: {
    type: { type: String, enum: ['iglesia', 'area', 'public', 'user', 'group'], default: 'public' },
    id: { type: Types.ObjectId }
  },
  visibility: {
    scope: { type: String, enum: ['followers', 'area', 'region', 'country', 'all'], default: 'followers' },
    areas: [{ type: Types.ObjectId }],
    country: { type: String, trim: true },
    region: { type: String, trim: true },
    // forceShow se usa para publicaciones obligatorias (ej. Director Nacional)
    forceShow: { type: Boolean, default: false }
  },
  likes: { type: Number, default: 0 },
  likedBy: [{ type: Types.ObjectId, ref: 'usuarios' }],
  comments: [comentarioSchema]
}, { timestamps: true });

// Índices útiles (feed por autor y recientes primero)
publicacionSchema.index({ 'author._id': 1, createdAt: -1 });

module.exports = model('publicaciones', publicacionSchema);
