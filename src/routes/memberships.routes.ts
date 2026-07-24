import { Router } from 'express'
import { authenticate, authorize } from '../middleware/auth.middleware'

const router = Router()

/**
 * GET / — Lista todas las membresías
 * Requiere autenticación y rol admin
 * TODO: Implementar la consulta real a la base de datos
 */
router.get('/', authenticate, authorize(['admin']), async (req, res) => {
  // TODO: query active memberships
  res.json([])
})

/**
 * PATCH /:userId — Actualiza el plan de membresía de un usuario
 * Requiere autenticación y rol admin
 * TODO: Implementar la lógica de actualización
 */
router.patch('/:userId', authenticate, authorize(['admin']), async (req, res) => {
  // TODO: update membership plan
  res.status(501).json({ message: 'Not implemented' })
})

export default router
