// Cliente de Prisma ORM — singleton que se reutiliza en toda la aplicación
// Prisma genera este cliente automáticamente a partir del schema.prisma
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export default prisma
