import { Router } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import prisma from '../lib/prisma'
import { JWT_SECRET } from '../lib/config'
import { asyncHandler } from '../lib/async-handler'
import { UserRole } from '@prisma/client'

const router = Router()

router.post('/register', asyncHandler(async (req, res) => {
  const { name, email, password } = req.body

  const hashedPassword = await bcrypt.hash(password, 10)
  const user = await prisma.user.create({
    data: { name, email, password: hashedPassword, role: UserRole.member }
  })

  const token = jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  )

  res.status(201).json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    token
  })
}))

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body
  const user = await prisma.user.findUnique({ where: { email } })

  if (!user || !(await bcrypt.compare(password, user.password))) {
    res.status(401).json({ error: 'Invalid credentials' })
    return
  }

  const token = jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  )

  res.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    token
  })
}))

export default router
