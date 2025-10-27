const usersService = require('../services/users.service');

exports.getProfile = async (req, res) => {

  try {
    const user = await usersService.getById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Usuario no encontrado' });
    res.json({
      _id: user._id,
      nombre: `${user.primernombreUsuario} ${user.segundonombreUsuario ?? ''}`.trim(),
      apellido: `${user.primerapellidoUsuario} ${user.segundoapellidoUsuario ?? ''}`.trim(),
      avatar: user.perfil?.perfilUsuario || '/avatars/default-blue.png',
      banner: user.perfil?.bannerUrl || '',
      bio: user.perfil?.biografia || user.biografia || '',
      correo: user.correoUsuario,
      telefono: user.contacto?.celular || user.celularUsuario || '',
      ubicacion: [
        user.contacto?.ciudad || user.ciudadUsuario,
        user.contacto?.subdivision || user.subdivisionUsuario,
        user.contacto?.paisCode || user.paisUsuario
      ].filter(Boolean).join(', '),
      pastor: user.ministerio?.pastor || user.pastor || '',
      iglesia: user.ministerio?.iglesiaNombre || user.iglesia || '',
      denominacion: user.ministerio?.denominacion || user.denominacion || '',
      direccionMinisterio: user.ministerio?.direccionMinisterio || user.direccionMinisterio || '',
      rolMinisterio: user.ministerio?.rolMinisterio || user.rolMinisterio || '',
      stats: user.stats || { eventos: 0, publicaciones: 0, amigos: 0 }
    });
  } catch (e) { res.status(500).json({ message: e.message }); }
};

exports.updateProfile = async (req, res) => {
  try {
    console.log('🔄 updateProfile called with ID:', req.params.id, 'Body:', JSON.stringify(req.body, null, 2));

    const user = await usersService.updateProfile(req.params.id, req.body);

    console.log('📋 User from service:', user ? 'Found' : 'NULL/UNDEFINED');
    console.log('🔍 User details:', user?.primernombreUsuario, user?.primerapellidoUsuario);

    if (!user) {
      console.error('❌ User not found or not updated');
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    // Devolver en el mismo formato que getProfile
    const formattedUser = {
      _id: user._id,
      nombre: `${user.primernombreUsuario} ${user.segundonombreUsuario ?? ''}`.trim(),
      apellido: `${user.primerapellidoUsuario} ${user.segundoapellidoUsuario ?? ''}`.trim(),
      avatar: user.perfil?.perfilUsuario || '/avatars/default-blue.png',
      banner: user.perfil?.bannerUrl || '',
      bio: user.perfil?.biografia || user.biografia || '',
      correo: user.correoUsuario,
      telefono: user.contacto?.celular || user.celularUsuario || '',
      ubicacion: [
        user.contacto?.ciudad || user.ciudadUsuario,
        user.contacto?.subdivision || user.subdivisionUsuario,
        user.contacto?.paisCode || user.paisUsuario
      ].filter(Boolean).join(', '),
      pastor: user.ministerio?.pastor || user.pastor || '',
      iglesia: user.ministerio?.iglesiaNombre || user.iglesia || '',
      denominacion: user.ministerio?.denominacion || user.denominacion || '',
      direccionMinisterio: user.ministerio?.direccionMinisterio || user.direccionMinisterio || '',
      rolMinisterio: user.ministerio?.rolMinisterio || user.rolMinisterio || '',
      stats: user.stats || { eventos: 0, publicaciones: 0, amigos: 0 }
    };

    console.log('✅ Formatted user:', formattedUser.nombre, formattedUser.apellido);
    res.json(formattedUser);
  } catch (e) {
    console.error('Error updating profile:', e);
    res.status(500).json({ message: e.message });
  }
};

exports.createUser = async (req, res) => {
  try {
    const user = await usersService.create(req.body);
    return res.status(201).json(user);
  } catch (err) {
    console.error('[createUser] payload:', req.body);
    console.error('[createUser] error:', err);

    // Duplicado de correo
    if (err?.code === 11000 && err?.keyPattern?.correoUsuario) {
      return res.status(409).json({ message: 'El correo ya está registrado' });
    }
    // Validación de Mongoose
    if (err?.name === 'ValidationError') {
      const detalles = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({ message: 'Datos inválidos', detalles });
    }
    return res.status(500).json({ message: err.message || 'Error creando usuario' });
  }
};

// List users by filters (iglesia, pais, nivel, areaId)
exports.list = async (req, res) => {
  try {
    const { iglesia, pais, nivel, areaId, q, limit } = req.query;
    const filters = {};
    if (iglesia) filters.iglesia = iglesia;
    if (areaId) {
      // areaId is a domain concept stored under user.estructuraOrganizacional.areaResponsabilidad.pais
      // we interpret areaId as a country code or identifier provided by frontend; if it's an ObjectId
      // the frontend should pass `pais` instead. For now prefer pais param.
    }
    if (pais) filters['estructuraOrganizacional.areaResponsabilidad.pais'] = pais;
    if (nivel) filters['estructuraOrganizacional.nivelJerarquico'] = nivel;
    if (q) filters.$or = [
      { primernombreUsuario: new RegExp(q, 'i') },
      { primerapellidoUsuario: new RegExp(q, 'i') },
      { correoUsuario: new RegExp(q, 'i') }
    ];

    const lim = Math.min(parseInt(limit || '50', 10), 200);
    const skp = parseInt(req.query.skip || '0', 10) || 0;
    const users = await usersService.search(filters, lim, skp);
    // Map to minimal public shape
    const mapped = users.map(u => ({
      _id: u._id,
      nombre: `${u.primernombreUsuario} ${u.segundonombreUsuario ?? ''}`.trim(),
      apellido: `${u.primerapellidoUsuario} ${u.segundoapellidoUsuario ?? ''}`.trim(),
      avatar: u.perfil?.perfilUsuario || '/avatars/default-blue.png'
    }));
    res.json({ ok: true, resultados: mapped, meta: { limit: lim, skip: skp, count: mapped.length } });
  } catch (e) {
    console.error('[users.list] error', e);
    res.status(500).json({ ok: false, message: e.message });
  }
};
