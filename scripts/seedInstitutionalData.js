// scripts/seedInstitutionalData.js
const connectDb = require('../src/config/db');
const Usuario = require('../src/models/usuarios.model');
const Area = require('../src/models/areas.model');
const Evento = require('../src/models/eventos.model');
const GroupFolder = require('../src/models/groupfolders.model');
const Resource = require('../src/models/resources.model');

async function run() {
  await connectDb();

  console.log('🔁 Limpiando datos de prueba (solo locales) - no se borran usuarios reales');

  // Crear usuario institucional de prueba
  let user = await Usuario.findOne({ correoUsuario: 'director.nacional@degader.test' });
  if (!user) {
    user = await Usuario.create({
      primernombreUsuario: 'Director',
      primerapellidoUsuario: 'Nacional',
      correoUsuario: 'director.nacional@degader.test',
      contraseniaUsuario: 'testpassword',
      fechaNacimientoUsuario: new Date('1980-01-01'),
      rolUsuario: 'Director Nacional',
      estructuraOrganizacional: { nivelJerarquico: 'nacional', areaResponsabilidad: { pais: 'AR' } }
    });
    console.log('👤 Usuario institucional creado:', user._id.toString());
  } else {
    console.log('👤 Usuario institucional ya existe:', user._id.toString());
  }

  // Crear área Psicosocial
  let area = await Area.findOne({ nombre: 'Psicosocial', pais: 'AR' });
  if (!area) {
    area = await Area.create({ nombre: 'Psicosocial', codigo: 'PSI', nivel: 'nacional', pais: 'AR', admins: [user._id] });
    console.log('🏷️ Area creada:', area._id.toString());
  } else {
    console.log('🏷️ Area ya existe:', area._id.toString());
  }

  // Crear evento
  let evento = await Evento.create({
    titulo: 'Capacitación Psicosocial - Nacional',
    descripcion: 'Evento de prueba para área Psicosocial',
    startAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    endAt: new Date(Date.now() + 8 * 24 * 3600 * 1000),
    location: 'Sala Principal',
    streamingUrl: '',
    createdBy: user._id,
    target: 'area',
    targetId: area._id
  });
  console.log('🎫 Evento creado:', evento._id.toString());

  // Crear group folder
  let folder = await GroupFolder.create({
    title: 'Carpeta Psicosocial Nacional',
    area: area._id,
    createdBy: user._id,
    permissions: { admins: [user._id], viewers: [] }
  });
  console.log('📁 GroupFolder creado:', folder._id.toString());

  // Crear recurso
  let resource = await Resource.create({
    title: 'Manual Psicosocial',
    type: 'pdf',
    url: '/uploads/manual_psicosocial.pdf',
    uploadedBy: user._id,
    target: 'area',
    targetId: area._id,
    access: { rolesAllowed: ['Psicosocial'], usersAllowed: [], public: false }
  });
  console.log('📚 Recurso creado:', resource._id.toString());

  console.log('✅ Seed completado');
  process.exit(0);
}

run().catch(e => {
  console.error('❌ Seed error', e);
  process.exit(1);
});
