const mongoose = require('mongoose')

const Schema = mongoose.Schema

const JoinRequestSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'usuarios', required: true },
  payload: { type: Object },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  createdAt: { type: Date, default: Date.now }
})

const MemberSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'usuarios', required: true },
  role: { type: String, default: 'member' },
  birthdate: { type: Date },
  avatar: { type: String },
  fullName: { type: String }
})

const GrupoSchema = new Schema({
  nombre: { type: String, required: true },
  descripcion: { type: String },
  tipo: { type: String, enum: ['normal', 'fundacion', 'iglesia'], default: 'normal' },
  avatar: { type: String },
  imagePerfilGroup: { type: String },
  members: [MemberSchema],
  joinRequests: [JoinRequestSchema],
  meta: { type: Object },
  estado: { type: String, enum: ['active', 'inactive', 'deleted'], default: 'active' },
  createdAt: { type: Date, default: Date.now }
})

module.exports = mongoose.model('Grupo', GrupoSchema)
