import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import http from 'http'
import jwt from 'jsonwebtoken'
import { buildSchema } from 'graphql'
import { graphqlHTTP } from 'express-graphql'
import { WebSocketServer } from 'ws'
import { useServer } from 'graphql-ws/lib/use/ws'
import { PORT, JWT_SECRET } from './lib/config'
import swaggerUi from 'swagger-ui-express'
import { swaggerSpec } from './lib/swagger'

import authRoutes from './routes/auth.routes'
import spacesRoutes from './routes/spaces.routes'
import reservationsRoutes from './routes/reservations.routes'
import membershipsRoutes from './routes/memberships.routes'
import { rootValue } from './graphql/resolvers'
import { subscriptionResolvers } from './graphql/subscriptions'
import { errorHandler } from './middleware/error-handler'

const typeDefs = fs.readFileSync(path.join(__dirname, 'graphql', 'schema.graphql'), 'utf8')
const schema = buildSchema(typeDefs)

// Vincula los resolvers de subscription al schema (buildSchema no lo hace automático)
const subscriptionType = schema.getSubscriptionType()
if (subscriptionType) {
  const fields = subscriptionType.getFields()
  for (const [name, resolver] of Object.entries(subscriptionResolvers)) {
    if (fields[name] && resolver.subscribe) {
      fields[name].subscribe = resolver.subscribe
    }
  }
}

const app = express()

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'SpaceHub API is running' })
})

app.use('/api/auth', authRoutes)
app.use('/api/spaces', spacesRoutes)
app.use('/api/reservations', reservationsRoutes)
app.use('/api/memberships', membershipsRoutes)

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec))

app.use('/api/graphql', graphqlHTTP((req) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '')
  let user = null
  if (token) {
    try {
      user = jwt.verify(token, JWT_SECRET)
    } catch {
      user = null
    }
  }
  return {
    schema,
    rootValue,
    graphiql: { headerEditorEnabled: true },
    context: { user }
  }
}))

// Middleware de error — DEBE IR AL FINAL después de todas las rutas
app.use(errorHandler)

const httpServer = http.createServer(app)

const wsServer = new WebSocketServer({
  server: httpServer,
  path: '/api/graphql',
})

useServer<Record<string, unknown>, { user: any }>({
  schema,
  onConnect: (ctx) => {
    const { authToken } = ctx.connectionParams || {}
    if (!authToken) {
      ctx.extra.user = null
      return true
    }
    try {
      ctx.extra.user = jwt.verify(authToken as string, JWT_SECRET)
      return true
    } catch {
      return false
    }
  },
  context: (ctx) => ctx.extra,
}, wsServer)

httpServer.listen(PORT, () => {
  console.log(`SpaceHub API running on port ${PORT}`)
  console.log(`GraphQL playground: http://localhost:${PORT}/api/graphql`)
  console.log(`REST API docs:    http://localhost:${PORT}/api/docs`)
  console.log(`GraphQL WebSocket: ws://localhost:${PORT}/api/graphql`)
})

export default app
