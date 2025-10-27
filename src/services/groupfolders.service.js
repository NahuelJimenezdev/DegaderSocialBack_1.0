const GroupFolder = require('../models/groupfolders.model');

exports.create = async (data) => GroupFolder.create(data);

exports.list = async (query = {}) => GroupFolder.find(query).sort({ createdAt: -1 });

exports.getById = async (id) => GroupFolder.findById(id);

exports.addFile = async (id, file) => {
  return GroupFolder.findByIdAndUpdate(id, { $push: { files: file } }, { new: true });
}
