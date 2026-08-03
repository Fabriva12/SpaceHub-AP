import prisma from '../lib/prisma'
import { Prisma, BookingStatus } from '@prisma/client'

export interface LocationOccupancy {
  location: string
  totalSpaces: number
  occupancyRate: number
  revenue: number
}

export interface TypeOccupancy {
  type: string
  totalSpaces: number
  occupancyRate: number
  revenue: number
}

export interface PeriodRevenue {
  period: string
  revenue: number
  bookingCount: number
}

export interface UserActivity {
  id: string
  name: string
  email: string
  totalBookings: number
  totalSpent: number
}

export interface OccupancyAnalytics {
  occupancyByLocation: LocationOccupancy[]
  occupancyByType: TypeOccupancy[]
  revenueByPeriod: PeriodRevenue[]
  topUsers: UserActivity[]
  membershipsExpiringSoon: number
}

function hoursBetween(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / (1000 * 60 * 60)
}

function getWeekStart(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  d.setHours(0, 0, 0, 0)
  return d
}

export async function getOccupancyAnalytics(
  startDate?: string,
  endDate?: string,
  period: string = 'day'
): Promise<OccupancyAnalytics> {
  const now = new Date()
  const start = startDate
    ? new Date(startDate)
    : new Date(now.getFullYear(), now.getMonth(), 1)
  const end = endDate ? new Date(endDate) : now

  end.setHours(23, 59, 59, 999)

  const allSpaces = await prisma.space.findMany({ where: { isActive: true } })

  const confirmedBookings = await prisma.booking.findMany({
    where: {
      status: BookingStatus.confirmed,
      startTime: { gte: start },
      endTime: { lte: end }
    }
  })

  const periodHours = hoursBetween(start, end) > 0 ? hoursBetween(start, end) : 1

  const occupancyByLocation = computeOccupancyByLocation(allSpaces, confirmedBookings, periodHours)
  const occupancyByType = computeOccupancyByType(allSpaces, confirmedBookings, periodHours)
  const revenueByPeriod = computeRevenueByPeriod(confirmedBookings, period)
  const topUsers = await computeTopUsers(start, end)
  const membershipsExpiringSoon = await countExpiringMemberships()

  return { occupancyByLocation, occupancyByType, revenueByPeriod, topUsers, membershipsExpiringSoon }
}

function computeOccupancyByLocation(
  allSpaces: { id: number; location: string }[],
  bookings: { spaceId: number; startTime: Date; endTime: Date; totalPrice: Prisma.Decimal | null }[],
  periodHours: number
): LocationOccupancy[] {
  const spacesByLocation: Record<string, number> = {}
  for (const s of allSpaces) {
    spacesByLocation[s.location] = (spacesByLocation[s.location] || 0) + 1
  }

  return Object.entries(spacesByLocation).map(([location, totalSpaces]) => {
    const locationSpaceIds = allSpaces
      .filter(s => s.location === location)
      .map(s => s.id)

    const locationBookings = bookings.filter(b => locationSpaceIds.includes(b.spaceId))

    const hoursBooked = locationBookings.reduce(
      (sum, b) => sum + hoursBetween(new Date(b.startTime), new Date(b.endTime)), 0
    )

    const availableHours = periodHours * totalSpaces
    const occupancyRate = availableHours > 0
      ? parseFloat(((hoursBooked / availableHours) * 100).toFixed(2))
      : 0

    const revenue = locationBookings.reduce(
      (sum, b) => sum + Number(b.totalPrice ?? 0), 0
    )

    return { location, totalSpaces, occupancyRate, revenue }
  })
}

function computeOccupancyByType(
  allSpaces: { id: number; type: string }[],
  bookings: { spaceId: number; startTime: Date; endTime: Date; totalPrice: Prisma.Decimal | null }[],
  periodHours: number
): TypeOccupancy[] {
  const spacesByType: Record<string, number> = {}
  for (const s of allSpaces) {
    spacesByType[s.type] = (spacesByType[s.type] || 0) + 1
  }

  return Object.entries(spacesByType).map(([type, totalSpaces]) => {
    const typeSpaceIds = allSpaces
      .filter(s => s.type === type)
      .map(s => s.id)

    const typeBookings = bookings.filter(b => typeSpaceIds.includes(b.spaceId))

    const hoursBooked = typeBookings.reduce(
      (sum, b) => sum + hoursBetween(new Date(b.startTime), new Date(b.endTime)), 0
    )

    const availableHours = periodHours * totalSpaces
    const occupancyRate = availableHours > 0
      ? parseFloat(((hoursBooked / availableHours) * 100).toFixed(2))
      : 0

    const revenue = typeBookings.reduce(
      (sum, b) => sum + Number(b.totalPrice ?? 0), 0
    )

    return { type, totalSpaces, occupancyRate, revenue }
  })
}

function computeRevenueByPeriod(
  bookings: { startTime: Date; totalPrice: Prisma.Decimal | null }[],
  period: string
): PeriodRevenue[] {
  const periodMap: Record<string, { revenue: number; bookingCount: number }> = {}

  for (const b of bookings) {
    const d = new Date(b.startTime)
    let key: string

    if (period === 'month') {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    } else if (period === 'week') {
      const weekStart = getWeekStart(d)
      const weekNum = Math.ceil(
        ((weekStart.getTime() - new Date(weekStart.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7
      )
      key = `${weekStart.getFullYear()}-W${String(weekNum).padStart(2, '0')}`
    } else {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    }

    if (!periodMap[key]) {
      periodMap[key] = { revenue: 0, bookingCount: 0 }
    }
    periodMap[key].revenue += Number(b.totalPrice ?? 0)
    periodMap[key].bookingCount += 1
  }

  return Object.entries(periodMap)
    .map(([periodLabel, data]) => ({
      period: periodLabel,
      revenue: parseFloat(data.revenue.toFixed(2)),
      bookingCount: data.bookingCount
    }))
    .sort((a, b) => a.period.localeCompare(b.period))
}

async function computeTopUsers(
  start: Date,
  end: Date
): Promise<UserActivity[]> {
  const topBookers = await prisma.booking.groupBy({
    by: ['userId'],
    where: {
      status: BookingStatus.confirmed,
      startTime: { gte: start },
      endTime: { lte: end }
    },
    _count: { id: true },
    orderBy: { _count: { id: 'desc' } },
    take: 5
  })

  if (topBookers.length === 0) return []

  const topUserIds = topBookers.map(b => b.userId)
  const topUserData = await prisma.user.findMany({
    where: { id: { in: topUserIds } }
  })

  const topUserSpending = await prisma.booking.findMany({
    where: {
      userId: { in: topUserIds },
      status: BookingStatus.confirmed,
      startTime: { gte: start },
      endTime: { lte: end }
    },
    select: { userId: true, totalPrice: true }
  })

  const spendingMap: Record<number, number> = {}
  for (const b of topUserSpending) {
    spendingMap[b.userId] = (spendingMap[b.userId] || 0) + Number(b.totalPrice ?? 0)
  }

  return topBookers.map(b => {
    const user = topUserData.find(u => u.id === b.userId)!
    return {
      id: user.id.toString(),
      name: user.name,
      email: user.email,
      totalBookings: b._count.id,
      totalSpent: parseFloat((spendingMap[b.userId] || 0).toFixed(2))
    }
  })
}

async function countExpiringMemberships(): Promise<number> {
  const soon = new Date()
  soon.setDate(soon.getDate() + 7)
  return prisma.membership.count({
    where: { endDate: { lte: soon } }
  })
}
