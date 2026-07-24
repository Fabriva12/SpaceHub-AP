import { Router } from 'express'
import prisma from '../lib/prisma'
import { authenticate, authorize } from '../middleware/auth.middleware'

const router = Router()

/**
 * GET / — Lista todos los espacios activos
 * Query params opcionales: type, minCapacity
 * No requiere autenticación
 */
router.get('/', async (req, res) => {
  const { type, minCapacity } = req.query

  // Construye filtros dinámicamente según los query params enviados
  const filters: any = {}

  if (type) {
    filters.type = type as string
  }

  // TODO: filter by minCapacity
  // TODO: filter by availability on date

  try {
    const spaces = await prisma.space.findMany({ where: filters })
    res.json(spaces)
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

/**
 * GET /:id — Obtiene un espacio por su ID
 * No requiere autenticación
 */
router.get('/:id', async (req, res) => {
  const { id } = req.params

  try {
    const space = await prisma.space.findUnique({
      where: { id: parseInt(id) }
    })

    // Si no existe el espacio, retorna 404
    if (!space) {
      return res.status(404).json({ error: 'Space not found' })
    }

    res.json(space)
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

/**
 * POST / — Crea un nuevo espacio de coworking
 * Recibe: name, type, capacity, pricePerHour
 * Requiere autenticación y rol admin
 */
router.post('/', authenticate, authorize(['admin']), async (req, res) => {
  const { name, type, capacity, pricePerHour } = req.body

  try {
    const space = await prisma.space.create({
      data: { name, type, capacity, pricePerHour, isActive: true }
    })
    res.status(201).json(space)
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

/**
 * PUT /:id — Actualiza un espacio existente
 * Requiere autenticación y rol admin
 */
router.put('/:id', authenticate, authorize(['admin']), async (req, res) => {
  // TODO: implement space update
  res.status(501).json({ message: 'Not implemented' })
})

/**
 * DELETE /:id — Elimina un espacio (soft delete o hard delete)
 * Requiere autenticación y rol admin
 */
router.delete('/:id', authenticate, authorize(['admin']), async (req, res) => {
  const { id } = req.params

  try {
    await prisma.space.delete({ where: { id: parseInt(id) } })
    res.json({ message: 'Space deleted' })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

export default router
