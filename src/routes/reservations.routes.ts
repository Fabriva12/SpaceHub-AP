import { Router } from 'express'
import prisma from '../lib/prisma'
import { authenticate } from '../middleware/auth.middleware'
import { asyncHandler } from '../lib/async-handler'
import { pubsub, EVENTS } from '../graphql/pubsub'
import { UserRole } from '@prisma/client'
import {
  createBookingWithRetry,
  getBookingById,
  listBookings,
  cancelBookingById,
  getFullBookingWithUser,
} from '../services/booking.service'

const router = Router()

router.post('/', authenticate, asyncHandler(async (req, res) => {
  const { spaceId, startTime, endTime } = req.body
  const userId = req.user.userId

  const start = new Date(startTime)
  const end = new Date(endTime)
  const parsedSpaceId = parseInt(spaceId)

  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) {
    res.status(404).json({ error: 'User not found' })
    return
  }

  const space = await prisma.space.findUnique({ where: { id: parsedSpaceId } })
  if (!space || !space.isActive) {
    res.status(404).json({ error: 'Space not found or inactive' })
    return
  }

  const booking = await createBookingWithRetry(userId, parsedSpaceId, start, end, space.pricePerHour)

  const fullBooking = await getFullBookingWithUser(booking.id)
  if (fullBooking) {
    pubsub.publish(EVENTS.RESERVATION_CREATED, {
      reservationCreated: JSON.parse(JSON.stringify(fullBooking))
    })
  }

  res.status(201).json(booking)
}))

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const where = req.user.role === UserRole.admin
    ? {}
    : { userId: req.user.userId }

  const bookings = await listBookings(where)
  res.json(bookings)
}))

router.get('/:id', authenticate, asyncHandler(async (req, res) => {
  const booking = await getBookingById(parseInt(req.params.id))

  if (!booking) {
    res.status(404).json({ error: 'Booking not found' })
    return
  }

  if (req.user.role !== UserRole.admin && booking.userId !== req.user.userId) {
    res.status(403).json({ error: 'Insufficient permissions' })
    return
  }

  res.json(booking)
}))

router.patch('/:id/cancel', authenticate, asyncHandler(async (req, res) => {
  const booking = await prisma.booking.findUnique({
    where: { id: parseInt(req.params.id) }
  })

  if (!booking) {
    res.status(404).json({ error: 'Booking not found' })
    return
  }

  if (req.user.role !== UserRole.admin && booking.userId !== req.user.userId) {
    res.status(403).json({ error: 'Insufficient permissions' })
    return
  }

  const updated = await cancelBookingById(parseInt(req.params.id))

  const canceledBooking = await getFullBookingWithUser(parseInt(req.params.id))
  if (canceledBooking) {
    pubsub.publish(EVENTS.RESERVATION_CANCELED, {
      reservationCanceled: JSON.parse(JSON.stringify(canceledBooking))
    })
  }

  res.json(updated)
}))

export default router
