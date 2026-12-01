import jwt from 'jsonwebtoken';

/**
 * Middleware para verificar si el usuario está autenticado con un Token JWT.
 */
export const verificarToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ 
      error: 'Acceso denegado. No se proporcionó un token de autenticación.' 
    });
  }

  try {
    const secreto = process.env.JWT_SECRET || 'clave_secreta_multitenant_2026';
    const decoded = jwt.verify(token, secreto);

    // Inyectamos la información del usuario autenticado en la petición
    req.usuario = decoded; 
    next();
  } catch (error) {
    return res.status(403).json({ 
      error: 'Token inválido o expirado. Inicie sesión nuevamente.' 
    });
  }
};

/**
 * Middleware para restringir el acceso según el rol del usuario.
 * @param  {...string} rolesPermitidos - Ej: 'SUPERADMIN', 'ADMIN_CENTRO'
 */
export const permitirRoles = (...rolesPermitidos) => {
  return (req, res, next) => {
    if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol)) {
      return res.status(403).json({ 
        error: 'No tiene permisos suficientes para realizar esta acción.' 
      });
    }
    next();
  };
};