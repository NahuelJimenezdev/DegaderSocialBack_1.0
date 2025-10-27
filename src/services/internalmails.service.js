const InternalMail = require('../models/internalmails.model');

exports.send = async (data) => {
  // data: { from, to: [], subject, body, attachments }
  return InternalMail.create(data);
}

exports.list = async (query = {}) => {
  const q = {};
  if (query.to) q.to = query.to;
  if (query.from) q.from = query.from;
  return InternalMail.find(q).sort({ createdAt: -1 });
}
