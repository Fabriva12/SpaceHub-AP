// Framework web minimalista para Node.js
import express from 'express'
// Middleware para habilitar CORS (Cross-Origin Resource Sharing)
import cors from 'cors'
// Módulo nativo para leer archivos del sistema
import fs from 'fs'
// Módulo nativo para resolver rutas de archivos
import path from 'path'
// Librería para crear y verificar JSON Web Tokens
import jwt from 'jsonwebtoken'
// Construye un schema GraphQL a partir de un string SDL
import { buildSchema } from 'graphql'
// Integra GraphQL con Express (incluye GraphiQL playground)
import { graphqlHTTP } from 'express-graphql'

// Rutas de autenticación (registro y login)
import authRoutes from './routes/auth.routes'
// Rutas CRUD para espacios de coworking
import spacesRoutes from './routes/spaces.routes'
// Rutas para gestionar reservas/booking
import reservationsRoutes from './routes/reservations.routes'
// Rutas para gestionar membresías de usuarios
import membershipsRoutes from './routes/memberships.routes'
// Resolvers que ejecutan la lógica de las queries GraphQL
import { rootValue } from './graphql/resolvers'

// Lee el schema GraphQL desde el archivo SDL y lo compila
const typeDefs = fs.readFileSync(path.join(__dirname, 'graphql', 'schema.graphql'), 'utf8')
const schema = buildSchema(typeDefs)

const app = express()
const PORT = process.env.PORT || 3000

// Habilita CORS para todas las rutas (permite requests desde otros dominios)
app.use(cors())
// Parsea bodies en formato JSON (Content-Type: application/json)
app.use(express.json())
// Parsea bodies de formularios URL-encoded (Content-Type: application/x-www-form-urlencoded)
app.use(express.urlencoded({ extended: true }))

// Endpoint raíz — funciona como health check para verificar que la API está activa
app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'SpaceHub API is running' })
})

// Montaje de rutas REST bajo el prefijo /api
app.use('/api/auth', authRoutes)          // Login, registro
app.use('/api/spaces', spacesRoutes)      // CRUD de espacios
app.use('/api/reservations', reservationsRoutes)  // Reservas
app.use('/api/memberships', membershipsRoutes)    // Membresías

// Endpoint GraphQL — incluye GraphiQL playground en el navegador
// Extrae el token JWT del header Authorization para inyectar el usuario en el contexto
app.use('/api/graphql', graphqlHTTP((req) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '')
  const user = token ? jwt.decode(token) : null
  return {
    schema,
    rootValue,
    graphiql: { headerEditorEnabled: true },
    context: { user }
  }
}))

// Inicia el servidor en el puerto configurado
app.listen(PORT, () => {
  console.log(`SpaceHub API running on port ${PORT}`)
  console.log(`GraphQL playground: http://localhost:${PORT}/api/graphql`)
})

export default app
