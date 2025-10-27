const { Schema, model, Types } = require('mongoose');

const GroupMessageSchema = new Schema({
  groupId: { type: Types.ObjectId, ref: 'grupos', required: true },
  sender: { type: Types.ObjectId, ref: 'usuarios', required: true },
  // If this message is a reply, store the referenced message id
  replyTo: { type: Types.ObjectId, ref: 'GroupMessage', default: null },
  content: { type: String, trim: true },
  attachments: [{
    type: { type: String, enum: ['image', 'video', 'audio', 'file', 'link'] },
    url: { type: String },
    name: { type: String },
    title: { type: String }
  }],
  // Reactions: array of emojis with list of user ids who reacted
  reactions: [{
    emoji: { type: String },
    users: [{ type: Types.ObjectId, ref: 'usuarios' }],
    count: { type: Number, default: 0 }
  }]
}, { timestamps: true });

// Índices para consultas eficientes
GroupMessageSchema.index({ groupId: 1, createdAt: 1 });
GroupMessageSchema.index({ sender: 1, createdAt: -1 });

module.exports = model('GroupMessage', GroupMessageSchema);