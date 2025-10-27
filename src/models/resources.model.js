const { Schema, model, Types } = require('mongoose');

const resourceSchema = new Schema({
  title: { type: String, required: true, trim: true },
  type: { type: String, enum: ['pdf', 'doc', 'audio', 'video', 'other'], default: 'pdf' },
  url: { type: String, required: true },
  uploadedBy: { type: Types.ObjectId, ref: 'usuarios' },
  target: { type: String, enum: ['area', 'iglesia', 'public'], default: 'area' },
  targetId: { type: Types.ObjectId },
  access: {
    rolesAllowed: [String],
    usersAllowed: [{ type: Types.ObjectId, ref: 'usuarios' }],
    public: { type: Boolean, default: false }
  }
}, { timestamps: true });

resourceSchema.index({ target: 1, targetId: 1 });

module.exports = model('resources', resourceSchema);
