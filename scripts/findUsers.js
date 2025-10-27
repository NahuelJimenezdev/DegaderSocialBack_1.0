// Script para encontrar usuarios existentes
const mongoose = require('mongoose');
require('dotenv').config();

// Conectar a la base de datos usando la misma configuración que el servidor
mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_ACCESS || 'mongodb://localhost:27017/degader', {
  serverSelectionTimeoutMS: 10000,
});

const Usuario = require('../src/models/usuarios.model');

async function findUsers() {
  try {
    const users = await Usuario.find().select('_id primernombreUsuario primerapellidoUsuario correoUsuario stats').limit(10);
    console.log('✅ Usuarios encontrados:', users.length);
    users.forEach(user => {
      console.log(`- ID: ${user._id}, Nombre: ${user.primernombreUsuario} ${user.primerapellidoUsuario}, Email: ${user.correoUsuario}`);
    });
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    mongoose.connection.close();
  }
}

findUsers();