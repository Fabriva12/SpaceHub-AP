import { Router } from 'express'
import prisma from '../lib/prisma'
import { authenticate, authorize } from '../middleware/auth.middleware'
import { asyncHandler } from '../lib/async-handler'
import { NotFoundError, ValidationError } from '../lib/errors'
import { BookingStatus, SpaceType } from '@prisma/client'

const SPACE_TYPES = Object.values(SpaceType)

const router = Router()

router.get('/', asyncHandler(async (req, res) => {
  const { type, minCapacity, availableAt, availableUntil } = req.query

  const filters: any = { isActive: true }

  if (type) {
    if (!SPACE_TYPES.includes(type as SpaceType)) {
      throw new ValidationError(`Invalid type. Must be one of: ${SPACE_TYPES.join(', ')}`)
    }
    filters.type = type as SpaceType
  }

  if (minCapacity) {
    filters.capacity = { gte: parseInt(minCapacity as string) }
  }

  if (availableAt || availableUntil) {
    if (!availableAt || !availableUntil) {
      throw new ValidationError('Both availableAt and availableUntil are required')
    }

    const start = new Date(availableAt as string)
    const end = new Date(availableUntil as string)

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new ValidationError('Invalid date format. Use ISO 8601.')
    }

    if (start >= end) {
      throw new ValidationError('availableAt must be before availableUntil')
    }

    const conflicts = await prisma.booking.findMany({
      where: {
        status: { not: BookingStatus.canceled },
        startTime: { lt: end },
        endTime: { gt: start }
      },
      select: { spaceId: true },
      distinct: ['spaceId']
    })

    if (conflicts.length > 0) {
      filters.id = { notIn: conflicts.map(c => c.spaceId) }
    }
  }

  const spaces = await prisma.space.findMany({ where: filters })
  res.json(spaces)
}))

router.get('/:id', asyncHandler(async (req, res) => {
  const space = await prisma.space.findUnique({
    where: { id: parseInt(req.params.id) }
  })

  if (!space) {
    throw new NotFoundError('Space not found')
  }

  res.json(space)
}))

router.post('/', authenticate, authorize(['admin']), asyncHandler(async (req, res) => {
  const { name, type, capacity, pricePerHour } = req.body

  if (!SPACE_TYPES.includes(type)) {
    throw new ValidationError(`Invalid type. Must be one of: ${SPACE_TYPES.join(', ')}`)
  }

  const space = await prisma.space.create({
    data: { name, type, capacity, pricePerHour, isActive: true }
  })
  res.status(201).json(space)
}))

router.put('/:id', authenticate, authorize(['admin']), asyncHandler(async (req, res) => {
  const { name, type, location, capacity, pricePerHour } = req.body

  if (type !== undefined && !SPACE_TYPES.includes(type)) {
    throw new ValidationError(`Invalid type. Must be one of: ${SPACE_TYPES.join(', ')}`)
  }

  const existing = await prisma.space.findUnique({ where: { id: parseInt(req.params.id) } })
  if (!existing) {
    throw new NotFoundError('Space not found')
  }

  const updated = await prisma.space.update({
    where: { id: parseInt(req.params.id) },
    data: {
      ...(name !== undefined && { name }),
      ...(type !== undefined && { type }),
      ...(location !== undefined && { location }),
      ...(capacity !== undefined && { capacity }),
      ...(pricePerHour !== undefined && { pricePerHour }),
    }
  })
  res.json(updated)
}))

router.delete('/:id', authenticate, authorize(['admin']), asyncHandler(async (req, res) => {
  const space = await prisma.space.update({
    where: { id: parseInt(req.params.id) },
    data: { isActive: false }
  })
  res.json({ message: 'Space deactivated', space })
}))

export default router
