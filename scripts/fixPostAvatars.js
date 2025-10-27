// scripts/fixPostAvatars.js
// Script para actualizar avatares de publicaciones existentes

const mongoose = require('mongoose');
const path = require('path');

// Definir modelos directamente para evitar conflictos con el servidor
const publicacionSchema = new mongoose.Schema({
  author: {
    _id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    name: String,
    avatar: String
  },
  text: String,
  imageUrl: String,
  likes: { type: Number, default: 0 },
  comments: [{
    author: {
      _id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
      name: String,
      avatar: String
    },
    text: String,
    createdAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

const usuarioSchema = new mongoose.Schema({
  primernombreUsuario: { type: String, required: true, trim: true, maxlength: 50 },
  primerapellidoUsuario: { type: String, required: true, trim: true, maxlength: 50 },
  perfil: {
    perfilUsuario: { type: String, default: "" },
    bannerUrl: { type: String, default: "" },
    biografia: { type: String, maxlength: 300 }
  }
}, { timestamps: true });

const Publicacion = mongoose.model('Publicacion', publicacionSchema);
const Usuario = mongoose.model('Usuario', usuarioSchema);

async function fixPostAvatars() {
  try {
    // Conectar a la base de datos
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/degader');
    console.log('📊 Conectado a MongoDB');

    // Obtener todas las publicaciones
    const posts = await Publicacion.find({});
    console.log(`🔍 Encontradas ${posts.length} publicaciones`);

    let updatedCount = 0;

    for (const post of posts) {
      try {
        // Buscar el usuario autor
        const user = await Usuario.findById(post.author._id);

        if (user) {
          // Actualizar el avatar con el campo correcto
          const newAvatar = user.perfil?.perfilUsuario || '/avatars/default-blue.png';

          await Publicacion.findByIdAndUpdate(post._id, {
            'author.avatar': newAvatar
          });

          console.log(`✅ Actualizada publicación ${post._id} - Avatar: ${newAvatar ? 'Con imagen' : 'Placeholder'}`);
          updatedCount++;
        } else {
          console.log(`⚠️  Usuario no encontrado para publicación ${post._id}`);
        }
      } catch (err) {
        console.error(`❌ Error actualizando publicación ${post._id}:`, err.message);
      }
    }

    console.log(`\n🎉 Proceso completado. ${updatedCount} publicaciones actualizadas.`);

  } catch (error) {
    console.error('❌ Error general:', error);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Desconectado de MongoDB');
  }
}

// Ejecutar el script
fixPostAvatars();