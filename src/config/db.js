const mongoose = require('mongoose');
const MONGO_URI = process.env.MONGO_ACCESS || 'mongodb://127.0.0.1:27017/degader';

module.exports = async () => {
  await mongoose.connect(MONGO_URI, { autoIndex: true });
  console.log('✅ MongoDB conectado');
};
