import { Router } from 'express'
import { authenticate, authorize } from '../middleware/auth.middleware'
import prisma from '../lib/prisma'
import { asyncHandler } from '../lib/async-handler'
import { NotFoundError, ValidationError } from '../lib/errors'
import { MembershipPlan } from '@prisma/client'

const MEMBERSHIP_PLANS = Object.values(MembershipPlan)

const router = Router()

router.get('/', authenticate, authorize(['admin']), asyncHandler(async (req, res) => {
  const memberships = await prisma.membership.findMany({
    include: { user: { select: { id: true, name: true, email: true, role: true } } },
    orderBy: { createdAt: 'desc' },
  })
  res.json(memberships)
}))

router.patch('/:userId', authenticate, authorize(['admin']), asyncHandler(async (req, res) => {
  const userId = parseInt(req.params.userId, 10)
  if (isNaN(userId)) {
    throw new ValidationError('Invalid userId')
  }

  const { plan } = req.body
  if (!plan || typeof plan !== 'string') {
    throw new ValidationError('Plan is required')
  }
  if (!MEMBERSHIP_PLANS.includes(plan as MembershipPlan)) {
    throw new ValidationError(`Invalid plan. Must be one of: ${MEMBERSHIP_PLANS.join(', ')}`)
  }

  const membership = await prisma.membership.findUnique({ where: { userId } })
  if (!membership) {
    throw new NotFoundError('Membership not found for this user')
  }

  const updated = await prisma.membership.update({
    where: { userId },
    data: { plan },
    include: { user: { select: { id: true, name: true, email: true, role: true } } },
  })

  res.json(updated)
}))

export default router
