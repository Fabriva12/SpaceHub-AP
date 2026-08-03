import { UserRole, SpaceType, MembershipPlan } from '@prisma/client'

export interface AuthUser {
  userId: number
  email: string
  role: UserRole
}

export interface UpdateSpaceBody {
  name?: string
  type?: SpaceType
  location?: string
  capacity?: number
  pricePerHour?: number
}

export interface CreateSpaceBody {
  name: string
  type: SpaceType
  capacity: number
  pricePerHour: number
  isActive?: boolean
}

export interface CreateBookingBody {
  spaceId: string
  startTime: string
  endTime: string
}

export interface UpdateMembershipBody {
  plan: MembershipPlan
}
