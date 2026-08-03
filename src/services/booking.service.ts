import prisma from '../lib/prisma'
import { Prisma, BookingStatus } from '@prisma/client'
import { ConflictError } from '../lib/errors'

export function calculatePrice(start: Date, end: Date, pricePerHour: number): Prisma.Decimal {
  const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60)
  return new Prisma.Decimal(hours * pricePerHour)
}

export async function checkAvailability(
  tx: Prisma.TransactionClient,
  spaceId: number,
  start: Date,
  end: Date
): Promise<boolean> {
  const conflict = await tx.booking.findFirst({
    where: {
      spaceId,
      startTime: { lt: end },
      endTime: { gt: start },
      status: { not: BookingStatus.canceled }
    }
  })
  return !conflict
}

export async function createBookingInTx(
  tx: Prisma.TransactionClient,
  userId: number,
  spaceId: number,
  start: Date,
  end: Date,
  pricePerHour: number
) {
  const available = await checkAvailability(tx, spaceId, start, end)
  if (!available) {
    throw new ConflictError('The space is not available at that time')
  }

  const totalPrice = calculatePrice(start, end, pricePerHour)

  return tx.booking.create({
    data: { userId, spaceId, startTime: start, endTime: end, status: BookingStatus.confirmed, totalPrice }
  })
}

export async function createBookingWithRetry(
  userId: number,
  spaceId: number,
  start: Date,
  end: Date,
  pricePerHour: number
) {
  let lastError: any
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(
        (tx) => createBookingInTx(tx, userId, spaceId, start, end, pricePerHour),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      )
    } catch (err: any) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') {
        lastError = err
        continue
      }
      throw err
    }
  }
  throw lastError || new Error('Booking failed after retries')
}

export function getBookingById(id: number) {
  return prisma.booking.findUnique({
    where: { id },
    include: { user: true, space: true }
  })
}

export function listBookings(where: any) {
  return prisma.booking.findMany({
    where,
    include: { user: true, space: true }
  })
}

export async function cancelBookingById(id: number) {
  return prisma.booking.update({
    where: { id },
    data: { status: BookingStatus.canceled }
  })
}

export function getFullBookingWithUser(id: number) {
  return prisma.booking.findUnique({
    where: { id },
    include: { user: true }
  })
}
