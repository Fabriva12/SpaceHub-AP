import { Request, Response, NextFunction } from 'express'
import { Prisma } from '@prisma/client'
import { AppError } from '../lib/errors'

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error(`[ERROR] ${err.name || 'Unknown'}: ${err.message}`)

  // AppError conocidos — status code explícito, mensaje controlado
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message })
    return
  }

  // Prisma — errores conocidos de la base de datos
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002':
        res.status(409).json({ error: 'A record with this value already exists' })
        return
      case 'P2025':
        res.status(404).json({ error: 'Record not found' })
        return
      case 'P2003':
        res.status(400).json({ error: 'Referenced record does not exist' })
        return
      case 'P2014':
        res.status(400).json({ error: 'Invalid data' })
        return
      case 'P2034':
        res.status(409).json({ error: 'Conflict, please retry' })
        return
      default:
        break
    }
  }

  // Prisma — error de validación en la query
  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json({ error: 'Invalid data provided' })
    return
  }

  // JSON malformado en el body
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Invalid JSON' })
    return
  }

  // Error genérico — nunca exponer error.message al cliente
  res.status(500).json({ error: 'Internal server error' })
}
