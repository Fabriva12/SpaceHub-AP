import { Router } from 'express'
// createHash genera hashes de contraseñas (MD5 en este caso)
import { createHash } from 'crypto'
import jwt from 'jsonwebtoken'
import prisma from '../lib/prisma'

const router = Router()
const JWT_SECRET = process.env.JWT_SECRET || 'secret123'

/**
 * POST /register — Registra un nuevo usuario
 * Recibe: name, email, password
 * Retorna: datos del usuario + token JWT
 */
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body

  // Hashea la contraseña con MD5 antes de guardarla en la DB
  const hashedPassword = createHash('md5').update(password).digest('hex')

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: 'member'  // Rol por defecto para nuevos registros
      }
    })

    // Genera un token JWT con el ID, email y rol del usuario (sin expiración)
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      JWT_SECRET
    )

    // Retorna el usuario (sin password) y el token
    res.status(201).json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      token
    })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

/**
 * POST /login — Inicia sesión con email y contraseña
 * Recibe: email, password
 * Retorna: datos del usuario + token JWT
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body

    // Hashea la contraseña ingresada para comparar con la guardada
    const hashedPassword = createHash('md5').update(password).digest('hex')

    // Busca el usuario por email único
    const user = await prisma.user.findUnique({ where: { email } })

    // Verifica que el usuario exista y que la contraseña coincida
    if (!user || user.password !== hashedPassword) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }

    // Genera el token JWT para la sesión
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      JWT_SECRET
    )

    res.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      token
    })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

export default router
