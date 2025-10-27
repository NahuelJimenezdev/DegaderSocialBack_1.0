const { Schema, model, Types } = require('mongoose');

const attachmentSchema = new Schema({
  filename: String,
  url: String
}, { _id: false });

const internalMailSchema = new Schema({
  from: { type: Types.ObjectId, ref: 'usuarios', required: true },
  to: [{ type: Types.ObjectId, ref: 'usuarios', required: true }],
  subject: { type: String, trim: true },
  body: { type: String },
  attachments: [attachmentSchema],
  folder: { type: String, enum: ['inbox', 'sent', 'drafts', 'pending', 'approved'], default: 'inbox' },
  readBy: [{ type: Types.ObjectId, ref: 'usuarios' }]
}, { timestamps: true });

internalMailSchema.index({ to: 1, from: 1, createdAt: -1 });

module.exports = model('internalmails', internalMailSchema);
