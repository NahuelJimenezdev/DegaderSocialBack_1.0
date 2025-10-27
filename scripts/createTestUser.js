// Script para crear usuario de prueba
const mongoose = require('mongoose');
require('dotenv').config();

// Conectar a la base de datos
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/degader', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const Usuario = require('../src/models/usuarios.model');

async function createTestUser() {
  try {
    // Crear usuario de prueba básico
    const testUser = new Usuario({
      primernombreUsuario: 'Daniela',
      primerapellidoUsuario: 'Ruiz',
      correoUsuario: 'daniela.ruiz@example.com',
      contraseniaUsuario: 'password123',
      fechaNacimientoUsuario: new Date('1990-05-15'),
      
      // Stats iniciales
      stats: {
        eventos: 0,
        publicaciones: 0,
        amigos: 1
      },
      
      // Rol y estado
      rolUsuario: 'Miembro',
      estadoUsuario: 'activo'
    });    await testUser.save();
    console.log('✅ Usuario de prueba creado exitosamente:', testUser);
  } catch (error) {
    console.error('❌ Error creando usuario de prueba:', error);
  } finally {
    mongoose.connection.close();
  }
}

createTestUser();