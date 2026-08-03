import { UserRole } from '@prisma/client'
import prisma from '../lib/prisma'
import { getSpacesWithFilters, getSpaceById } from '../services/space.service'
import { getOccupancyAnalytics } from '../services/analytics.service'

function requireAdmin(context: any): void {
  if (!context?.user || context.user.role !== UserRole.admin) {
    throw new Error('Not authorized')
  }
}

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

export const rootValue = {
  spaces: async (
    { type, minCapacity }: { type?: string; minCapacity?: number },
    context: any
  ) => {
    requireAdmin(context)
    return formatDates(await getSpacesWithFilters(type, minCapacity))
  },

  space: async (
    { id }: { id: string },
    context: any
  ) => {
    requireAdmin(context)
    return formatDates(await getSpaceById(parseInt(id)))
  },

  occupancyAnalytics: async (
    { startDate, endDate, period = 'day' }: {
      startDate?: string
      endDate?: string
      period?: string
    },
    context: any
  ) => {
    requireAdmin(context)
    return getOccupancyAnalytics(startDate, endDate, period)
  }
}
