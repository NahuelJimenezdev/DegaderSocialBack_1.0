const { Schema, model, Types } = require('mongoose');

const fileSchema = new Schema({
  filename: String,
  url: String,
  uploadedBy: { type: Types.ObjectId, ref: 'usuarios' },
  uploadedAt: { type: Date, default: Date.now }
}, { _id: false });

const groupFolderSchema = new Schema({
  title: { type: String, required: true, trim: true },
  area: { type: Types.ObjectId, ref: 'areas' },
  iglesia: { type: Types.ObjectId, ref: 'iglesias' },
  createdBy: { type: Types.ObjectId, ref: 'usuarios' },
  files: [fileSchema],
  permissions: {
    admins: [{ type: Types.ObjectId, ref: 'usuarios' }],
    viewers: [{ type: Types.ObjectId, ref: 'usuarios' }]
  }
}, { timestamps: true });

groupFolderSchema.index({ area: 1, iglesia: 1 });

module.exports = model('groupfolders', groupFolderSchema);
