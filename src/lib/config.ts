import 'dotenv/config'

export const JWT_SECRET = (() => {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    console.error('FATAL: JWT_SECRET no está definida en el entorno')
    process.exit(1)
  }
  return secret
})()

export const PORT = Number(process.env.PORT) || 3000
