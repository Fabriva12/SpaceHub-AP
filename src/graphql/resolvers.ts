import prisma from '../lib/prisma'

/**
 * Recorre un objeto de forma recursiva y convierte todas las propiedades Date
 * a strings ISO — necesario porque GraphQL no tiene tipo Date nativo
 */
function formatDates(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj
  if (obj instanceof Date) return obj.toISOString()
  if (Array.isArray(obj)) return obj.map(formatDates)
  const result: any = {}
  for (const [key, value] of Object.entries(obj)) {
    result[key] = formatDates(value)
  }
  return result
}

/**
 * Calcula la diferencia en horas entre dos fechas
 */
function hoursBetween(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / (1000 * 60 * 60)
}

/**
 * Retorna el inicio de la semana (lunes) para una fecha dada
 */
function getWeekStart(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  d.setHours(0, 0, 0, 0)
  return d
}

/**
 * Resolvers GraphQL — cada función corresponde a una query del schema
 */
export const rootValue = {
  /**
   * spaces(type, minCapacity) — Lista espacios con filtros opcionales
   */
  spaces: async ({ type, minCapacity }: { type?: string; minCapacity?: number }) => {
    return formatDates(
      await prisma.space.findMany({
        where: {
          ...(type && { type }),
          ...(minCapacity && { capacity: { gte: minCapacity } })
        },
        include: { bookings: { include: { user: true } } }
      })
    )
  },

  /**
   * space(id) — Obtiene un espacio específico por ID
   */
  space: async ({ id }: { id: string }) => {
    return formatDates(
      await prisma.space.findUnique({
        where: { id: parseInt(id) },
        include: { bookings: { include: { user: true } } }
      })
    )
  },

  /**
   * occupancyAnalytics — Métricas agregadas del coworking con filtrado por fecha
   *
   * Parámetros:
   * - startDate: inicio del período (default: primer día del mes actual)
   * - endDate: fin del período (default: hoy)
   * - period: granularidad "day"|"week"|"month" (default: "day")
   */
  occupancyAnalytics: async ({
    startDate,
    endDate,
    period = 'day'
  }: {
    startDate?: string
    endDate?: string
    period?: string
  }) => {
    // ── Rango de fechas ──
    const now = new Date()
    const start = startDate
      ? new Date(startDate)
      : new Date(now.getFullYear(), now.getMonth(), 1)
    const end = endDate ? new Date(endDate) : now

    // Ajustar endDate para incluir todo el día (23:59:59.999)
    end.setHours(23, 59, 59, 999)

    // ── Datos base ──
    const allSpaces = await prisma.space.findMany({ where: { isActive: true } })

    const confirmedBookings = await prisma.booking.findMany({
      where: {
        status: 'confirmed',
        startTime: { gte: start },
        endTime: { lte: end }
      }
    })

    // ── Cálculo de horas totales del período ──
    const periodHours = hoursBetween(start, end) > 0 ? hoursBetween(start, end) : 1

    // ══════════════════════════════════════════════════════════════
    // 1. OCUPACIÓN POR SEDE (location)
    // ══════════════════════════════════════════════════════════════
    const spacesByLocation: Record<string, number> = {}
    for (const s of allSpaces) {
      spacesByLocation[s.location] = (spacesByLocation[s.location] || 0) + 1
    }

    const occupancyByLocation = Object.entries(spacesByLocation).map(([location, totalSpaces]) => {
      const locationSpaceIds = allSpaces
        .filter(s => s.location === location)
        .map(s => s.id)

      const locationBookings = confirmedBookings.filter(b =>
        locationSpaceIds.includes(b.spaceId)
      )

      const hoursBooked = locationBookings.reduce(
        (sum, b) => sum + hoursBetween(new Date(b.startTime), new Date(b.endTime)), 0
      )

      const availableHours = periodHours * totalSpaces
      const occupancyRate = availableHours > 0
        ? parseFloat(((hoursBooked / availableHours) * 100).toFixed(2))
        : 0

      const revenue = locationBookings.reduce(
        (sum, b) => sum + parseFloat(b.totalPrice || '0'), 0
      )

      return { location, totalSpaces, occupancyRate, revenue }
    })

    // ══════════════════════════════════════════════════════════════
    // 2. OCUPACIÓN POR TIPO DE ESPACIO
    // ══════════════════════════════════════════════════════════════
    const spacesByType: Record<string, number> = {}
    for (const s of allSpaces) {
      spacesByType[s.type] = (spacesByType[s.type] || 0) + 1
    }

    const occupancyByType = Object.entries(spacesByType).map(([type, totalSpaces]) => {
      const typeSpaceIds = allSpaces
        .filter(s => s.type === type)
        .map(s => s.id)

      const typeBookings = confirmedBookings.filter(b =>
        typeSpaceIds.includes(b.spaceId)
      )

      const hoursBooked = typeBookings.reduce(
        (sum, b) => sum + hoursBetween(new Date(b.startTime), new Date(b.endTime)), 0
      )

      const availableHours = periodHours * totalSpaces
      const occupancyRate = availableHours > 0
        ? parseFloat(((hoursBooked / availableHours) * 100).toFixed(2))
        : 0

      const revenue = typeBookings.reduce(
        (sum, b) => sum + parseFloat(b.totalPrice || '0'), 0
      )

      return { type, totalSpaces, occupancyRate, revenue }
    })

    // ══════════════════════════════════════════════════════════════
    // 3. INGRESOS POR PERÍODO
    // ══════════════════════════════════════════════════════════════
    const periodMap: Record<string, { revenue: number; bookingCount: number }> = {}

    for (const b of confirmedBookings) {
      const d = new Date(b.startTime)
      let key: string

      if (period === 'month') {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      } else if (period === 'week') {
        const weekStart = getWeekStart(d)
        key = `${weekStart.getFullYear()}-W${String(
          Math.ceil(((weekStart.getTime() - new Date(weekStart.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7)
        ).padStart(2, '0')}`
      } else {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      }

      if (!periodMap[key]) {
        periodMap[key] = { revenue: 0, bookingCount: 0 }
      }
      periodMap[key].revenue += parseFloat(b.totalPrice || '0')
      periodMap[key].bookingCount += 1
    }

    const revenueByPeriod = Object.entries(periodMap)
      .map(([periodLabel, data]) => ({
        period: periodLabel,
        revenue: parseFloat(data.revenue.toFixed(2)),
        bookingCount: data.bookingCount
      }))
      .sort((a, b) => a.period.localeCompare(b.period))

    // ══════════════════════════════════════════════════════════════
    // 4. TOP USUARIOS POR ACTIVIDAD
    // ══════════════════════════════════════════════════════════════
    const topBookers = await prisma.booking.groupBy({
      by: ['userId'],
      where: {
        status: 'confirmed',
        startTime: { gte: start },
        endTime: { lte: end }
      },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 5
    })

    const topUserIds = topBookers.map(b => b.userId)
    const topUserData = await prisma.user.findMany({
      where: { id: { in: topUserIds } }
    })

    // Calcula el gasto total por usuario con una query separada
    const topUserSpending = await prisma.booking.findMany({
      where: {
        userId: { in: topUserIds },
        status: 'confirmed',
        startTime: { gte: start },
        endTime: { lte: end }
      },
      select: { userId: true, totalPrice: true }
    })

    const spendingMap: Record<number, number> = {}
    for (const b of topUserSpending) {
      spendingMap[b.userId] = (spendingMap[b.userId] || 0) + parseFloat(b.totalPrice || '0')
    }

    const topUsers = topBookers.map(b => {
      const user = topUserData.find(u => u.id === b.userId)!
      return {
        id: user.id.toString(),
        name: user.name,
        email: user.email,
        totalBookings: b._count.id,
        totalSpent: parseFloat((spendingMap[b.userId] || 0).toFixed(2))
      }
    })

    // ══════════════════════════════════════════════════════════════
    // 5. MEMBRESÍAS POR VENCER (7 días)
    // ══════════════════════════════════════════════════════════════
    const soon = new Date()
    soon.setDate(soon.getDate() + 7)
    const expiringList = await prisma.membership.findMany({
      where: { endDate: { lte: soon } }
    })

    return {
      occupancyByLocation,
      occupancyByType,
      revenueByPeriod,
      topUsers,
      membershipsExpiringSoon: expiringList.length
    }
  }
}
