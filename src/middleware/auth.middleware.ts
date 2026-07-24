import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'

// Secret para firmar/verificar tokens — en producción debe estar en variables de entorno
const JWT_SECRET = process.env.JWT_SECRET || 'secret123'

/**
 * Middleware de autenticación JWT.
 * Flujo: extraer header → validar formato → decodificar token → inyectar usuario en req
 */
export const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization

  // Verifica que exista el header y que empiece con "Bearer "
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token required' })
  }

  // Extrae el token quitando el prefijo "Bearer "
  const token = authHeader.split(' ')[1]

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any

    if (!decoded) {
      return res.status(401).json({ error: 'Invalid token' })
    }

    // Inyecta el usuario decodificado en la request para que los controllers lo usen
    req.user = decoded
    next()
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' })
  }
}

/**
 * Middleware de autorización por roles.
 * Debe usarse DESPUÉS de authenticate (req.user ya debe estar inyectado).
 * Verifica que el rol del usuario esté dentro de los roles permitidos.
 */
export const authorize = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' })
    }
    next()
  }
}
