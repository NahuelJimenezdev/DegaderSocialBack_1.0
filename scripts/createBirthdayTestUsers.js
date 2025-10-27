// Script para crear 3 usuarios de prueba y agregarlos como amigos de una usuaria existente
const mongoose = require('mongoose');
require('dotenv').config();

// Conectar a la base de datos
const mongoUri = process.env.MONGODB_URI || process.env.MONGO_ACCESS || 'mongodb://localhost:27017/degader'
console.log('createBirthdayTestUsers: using mongoUri=', mongoUri)
mongoose.connect(mongoUri, {
  // aumentar timeout para diagnosticar problemas de red
  serverSelectionTimeoutMS: 30000,
  connectTimeoutMS: 30000,
}).catch(err => {
  console.error('Mongoose initial connect error:', err && err.message)
})

const Usuario = require('../src/models/usuarios.model');

async function run() {
  try {
    // Allow passing targetId as CLI arg or env var for flexibility
    const cliId = process.argv[2]
    const envId = process.env.TARGET_USER_ID
    const targetId = cliId || envId || '68f314cf64aaabae2cc13d98' // id provisto por defecto

    // comprobar que exista la usuaria target
    const target = await Usuario.findById(targetId)
    if (!target) {
      console.error('Usuario target no encontrado con id:', targetId)
      return process.exit(1)
    }

    // crear 3 usuarios de prueba con distintas fechas de nacimiento
    const usersData = [
      {
        primernombreUsuario: 'Carlos',
        primerapellidoUsuario: 'Pérez',
        correoUsuario: 'carlos.test@example.com',
        contraseniaUsuario: 'password123',
        fechaNacimientoUsuario: new Date('1993-09-21'),
        perfil: { perfilUsuario: '/avatars/default-blue.png' },
        estadoUsuario: 'activo'
      },
      {
        primernombreUsuario: 'María',
        primerapellidoUsuario: 'Gómez',
        correoUsuario: 'maria.test@example.com',
        contraseniaUsuario: 'password123',
        fechaNacimientoUsuario: new Date(), // hoy
        perfil: { perfilUsuario: '/avatars/default-blue.png' },
        estadoUsuario: 'activo'
      },
      {
        primernombreUsuario: 'Luis',
        primerapellidoUsuario: 'Suárez',
        correoUsuario: 'luis.test@example.com',
        contraseniaUsuario: 'password123',
        fechaNacimientoUsuario: new Date(new Date().getFullYear() - 2, new Date().getMonth(), new Date().getDate() - 1), // ayer, 28 años
        perfil: { perfilUsuario: '/avatars/default-blue.png' },
        estadoUsuario: 'activo'
      },
      {
        primernombreUsuario: 'Joselin',
        primerapellidoUsuario: 'Jimenez',
        correoUsuario: 'joselin.test@example.com',
        contraseniaUsuario: 'password123',
        fechaNacimientoUsuario: new Date(1959, 3, 7), // 07 de abril de 1956
        perfil: { perfilUsuario: '/avatars/default-blue.png' },
        estadoUsuario: 'activo'
      },
      {
        primernombreUsuario: 'Carolina',
        primerapellidoUsuario: 'Matiz',
        correoUsuario: 'carolina.test@example.com',
        contraseniaUsuario: 'password123',
        fechaNacimientoUsuario: new Date(1966, 2, 3), // 03 de marzo de 1966
        perfil: { perfilUsuario: '/avatars/default-blue.png' },
        estadoUsuario: 'activo'
      },
      {
        primernombreUsuario: 'Carol',
        primerapellidoUsuario: 'Jimenez',
        correoUsuario: 'carol.test@example.com',
        contraseniaUsuario: 'password123',
        fechaNacimientoUsuario: new Date(1992, 0, 25), // 25 de enero de 1992
        perfil: { perfilUsuario: '/avatars/default-blue.png' },
        estadoUsuario: 'activo'
      }
    ]

    const created = []
    for (const u of usersData) {
      // evitar duplicados por correo
      let exists = await Usuario.findOne({ correoUsuario: u.correoUsuario })
      if (exists) {
        console.log('Usuario ya existe, reutilizando:', exists.correoUsuario)
        created.push(exists)
        continue
      }
      const nu = new Usuario({
        primernombreUsuario: u.primernombreUsuario,
        primerapellidoUsuario: u.primerapellidoUsuario,
        correoUsuario: u.correoUsuario,
        contraseniaUsuario: u.contraseniaUsuario,
        fechaNacimientoUsuario: u.fechaNacimientoUsuario,
        perfil: u.perfil,
        estadoUsuario: u.estadoUsuario,
        stats: { amigos: 0 }
      })
      await nu.save()
      created.push(nu)
      console.log('Usuario creado:', nu._id.toString())
    }

    // Añadirlos como amigos de la usuaria target (evitar duplicados)
    const addedIds = created.map(c => c._id)
    target.amigos = target.amigos || []
    for (const id of addedIds) {
      if (!target.amigos.find(a => a.toString() === id.toString())) {
        target.amigos.push(id)
      }
    }
    await target.save()
    console.log('Se añadieron amigos a la usuaria target. Total amigos ahora:', target.amigos.length)

    // Opcional: para reciprocidad, agregar target como amigo de los creados
    for (const c of created) {
      c.amigos = c.amigos || []
      if (!c.amigos.find(a => a.toString() === target._id.toString())) {
        c.amigos.push(target._id)
        await c.save()
      }
    }

    console.log('Operación completada con éxito.')
  } catch (err) {
    console.error('Error en script:', err)
  } finally {
    mongoose.connection.close()
  }
}

run()
