const mongoose = require('mongoose');
require('dotenv').config();

const mongoUri = process.env.MONGODB_URI || process.env.MONGO_ACCESS || 'mongodb://localhost:27017/degader'
mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });

const Usuario = require('../src/models/usuarios.model');

async function run() {
  try {
    const id = '68cc8c46234923da293016e6'
    const daniela = await Usuario.findById(id).populate('amigos', '_id primernombreUsuario primerapellidoUsuario correoUsuario fechaNacimientoUsuario perfil')
    if (!daniela) {
      console.error('No se encontró a Daniela con id', id)
      return process.exit(1)
    }
    console.log(`Daniela: ${daniela.primernombreUsuario} ${daniela.primerapellidoUsuario} - amigos: ${daniela.amigos.length}`)
    daniela.amigos.forEach(a => {
      console.log(`- ${a._id} | ${a.primernombreUsuario} ${a.primerapellidoUsuario} | fechaNacimientoUsuario: ${a.fechaNacimientoUsuario} | perfil:${JSON.stringify(a.perfil)}`)
    })
  } catch (err) {
    console.error('Error:', err.message || err)
  } finally {
    mongoose.connection.close()
  }
}

run()
