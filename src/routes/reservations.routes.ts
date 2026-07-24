import { Router } from 'express'
import prisma from '../lib/prisma'
import { authenticate } from '../middleware/auth.middleware'

const router = Router()

/**
 * POST / — Crea una nueva reserva/booking
 * Requiere autenticación (el userId se extrae del token JWT)
 * Recibe: spaceId, startTime, endTime
 */
router.post('/', authenticate, async (req, res) => {
  const { spaceId, startTime, endTime } = req.body
  const userId = req.user.userId

  const start = new Date(startTime)
  const end = new Date(endTime)

  try {
    // Verifica que el usuario exista en la base de datos
    const user = await prisma.user.findUnique({
      where: { id: userId }
    })

    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    // Verifica que el espacio exista y esté activo
    const space = await prisma.space.findUnique({
      where: { id: parseInt(spaceId) }
    })

    if (!space || !space.isActive) {
      return res.status(404).json({ error: 'Space not found or inactive' })
    }

    // Verifica si hay conflictos con reservas existentes para el mismo espacio
    const conflict = await prisma.booking.findFirst({
      where: {
        spaceId: parseInt(spaceId),
        startTime: { lt: end },
        endTime: { gt: start },
        status: { not: 'canceled' }
      }
    })

    if (conflict) {
      return res.status(409).json({ error: 'The space is not available at that time' })
    }

    // Calcula el precio total: duración en horas * precio por hora
    const durationMs = end.getTime() - start.getTime()
    const durationHours = durationMs / (1000 * 60 * 60)
    const totalPrice = (durationHours * space.pricePerHour).toFixed(2)

    // Crea la reserva con estado "confirmed"
    const booking = await prisma.booking.create({
      data: {
        userId,
        spaceId: parseInt(spaceId),
        startTime: start,
        endTime: end,
        status: 'confirmed',
        totalPrice
      }
    })

    res.status(201).json(booking)
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

/**
 * GET / — Lista reservas
 * Admin: ve todas las reservas
 * Member: solo ve sus propias reservas
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const where = req.user.role === 'admin'
      ? {}
      : { userId: req.user.userId }

    const bookings = await prisma.booking.findMany({
      where,
      include: { user: true, space: true }
    })
    res.json(bookings)
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

/**
 * GET /:id — Obtiene una reserva por su ID
 * Admin: puede ver cualquier reserva
 * Member: solo puede ver sus propias reservas
 */
router.get('/:id', authenticate, async (req, res) => {
  const { id } = req.params

  try {
    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(id) },
      include: { user: true, space: true }
    })

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' })
    }

    if (req.user.role !== 'admin' && booking.userId !== req.user.userId) {
      return res.status(403).json({ error: 'Insufficient permissions' })
    }

    res.json(booking)
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

/**
 * PATCH /:id/cancel — Cancela una reserva existente
 * Admin: puede cancelar cualquier reserva
 * Member: solo puede cancelar sus propias reservas
 */
router.patch('/:id/cancel', authenticate, async (req, res) => {
  const { id } = req.params

  try {
    const booking = await prisma.booking.findUnique({
      where: { id: parseInt(id) }
    })

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' })
    }

    if (req.user.role !== 'admin' && booking.userId !== req.user.userId) {
      return res.status(403).json({ error: 'Insufficient permissions' })
    }

    const updated = await prisma.booking.update({
      where: { id: parseInt(id) },
      data: { status: 'canceled' }
    })
    res.json(updated)
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

export default router
