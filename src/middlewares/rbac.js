exports.requireRole = (allowedRoles = []) => {
  return (req, res, next) => {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ message: 'No autorizado' });
      if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) return next();
      if (allowedRoles.includes(user.rolUsuario) || allowedRoles.includes(user.role)) return next();
      return res.status(403).json({ message: 'Permisos insuficientes' });
    } catch (e) {
      return res.status(500).json({ message: 'Error en autorización' });
    }
  };
};
