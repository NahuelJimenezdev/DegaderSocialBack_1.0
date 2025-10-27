const mongoose = require('mongoose');
const Publicacion = require('./src/models/publicaciones.model');

async function testGroupPosts() {
  try {
    // Conectar a la base de datos
    await mongoose.connect('mongodb://localhost:27017/degader', {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });

    console.log('✅ Conectado a MongoDB');

    // Crear una publicación de prueba para grupo
    const testGroupPost = {
      author: {
        _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439011'), // ID de prueba
        name: 'Usuario de Prueba',
        avatar: '/avatars/default-blue.png'
      },
      text: 'Esta es una publicación de prueba para un grupo',
      target: {
        type: 'group',
        id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439012') // ID de grupo de prueba
      }
    };

    const post = await Publicacion.create(testGroupPost);
    console.log('✅ Publicación de grupo creada:', post._id);

    // Verificar que getFeed no la incluya (simular query)
    const feedPosts = await Publicacion.find({
      'author._id': { $in: [new mongoose.Types.ObjectId('507f1f77bcf86cd799439011')] },
      $or: [
        { 'target.type': { $ne: 'group' } },
        { 'target': { $exists: false } }
      ]
    });

    console.log('📋 Publicaciones en feed general:', feedPosts.length);

    // Verificar que getGroupPosts la incluya
    const groupPosts = await Publicacion.find({
      'target.type': 'group',
      'target.id': new mongoose.Types.ObjectId('507f1f77bcf86cd799439012')
    });

    console.log('📋 Publicaciones en grupo:', groupPosts.length);

    // Limpiar
    await Publicacion.findByIdAndDelete(post._id);
    console.log('🧹 Publicación de prueba eliminada');

    await mongoose.disconnect();
    console.log('✅ Desconectado de MongoDB');

  } catch (error) {
    console.error('❌ Error:', error);
  }
}

testGroupPosts();