import prisma from '../lib/prisma'
import { SpaceType, BookingStatus } from '@prisma/client'

export function listSpaces(filters: any) {
  return prisma.space.findMany({ where: filters })
}

export function getSpaceById(id: number) {
  return prisma.space.findUnique({
    where: { id },
    include: { bookings: { include: { user: true } } }
  })
}

export function getSpacesWithFilters(type?: string, minCapacity?: number) {
  return prisma.space.findMany({
    where: {
      ...(type && { type: type as SpaceType }),
      ...(minCapacity && { capacity: { gte: minCapacity } })
    },
    include: { bookings: { include: { user: true } } }
  })
}

export function getActiveSpaces() {
  return prisma.space.findMany({ where: { isActive: true } })
}

export async function getBookedSpaceIds(
  start: Date,
  end: Date
): Promise<number[]> {
  const conflicts = await prisma.booking.findMany({
    where: {
      status: { not: BookingStatus.canceled },
      startTime: { lt: end },
      endTime: { gt: start }
    },
    select: { spaceId: true },
    distinct: ['spaceId']
  })
  return conflicts.map(c => c.spaceId)
}

export function createSpace(data: {
  name: string
  type: SpaceType
  capacity: number
  pricePerHour: number
}) {
  return prisma.space.create({
    data: { ...data, isActive: true }
  })
}

export function updateSpace(id: number, data: Partial<{
  name: string
  type: SpaceType
  location: string
  capacity: number
  pricePerHour: number
}>) {
  return prisma.space.update({ where: { id }, data })
}

export function deactivateSpace(id: number) {
  return prisma.space.update({
    where: { id },
    data: { isActive: false }
  })
}
