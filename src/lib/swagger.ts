import { OpenAPIV3 } from 'openapi-types'

export const swaggerSpec: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: {
    title: 'SpaceHub API',
    version: '1.0.0',
    description: 'API REST de gestión de espacios de coworking — reservas, membresías y analíticas.\n\nTambién disponible: [GraphQL Playground](/api/graphql) y [Subscriptions WebSocket](ws://localhost:3000/api/graphql).',
  },
  servers: [
    { url: 'http://localhost:3000', description: 'Local development' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Token JWT obtenido de POST /api/auth/login o POST /api/auth/register'
      }
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['member', 'admin'] },
        }
      },
      Space: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          type: { type: 'string', enum: ['office', 'meeting_room', 'desk'] },
          location: { type: 'string' },
          capacity: { type: 'integer' },
          pricePerHour: { type: 'integer' },
          isActive: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
        }
      },
      Booking: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          userId: { type: 'integer' },
          spaceId: { type: 'integer' },
          startTime: { type: 'string', format: 'date-time' },
          endTime: { type: 'string', format: 'date-time' },
          status: { type: 'string', enum: ['confirmed', 'canceled', 'pending'] },
          totalPrice: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
        }
      },
      Membership: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          userId: { type: 'integer' },
          plan: { type: 'string', enum: ['basic', 'premium', 'enterprise'] },
          startDate: { type: 'string', format: 'date-time' },
          endDate: { type: 'string', format: 'date-time' },
          createdAt: { type: 'string', format: 'date-time' },
        }
      },
      Error: {
        type: 'object',
        properties: {
          error: { type: 'string' }
        }
      }
    }
  },
  paths: {
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registrar nuevo usuario',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Juan Pérez' },
                  email: { type: 'string', format: 'email', example: 'juan@example.com' },
                  password: { type: 'string', format: 'password', example: 'miPassword123' },
                }
              }
            }
          }
        },
        responses: {
          '201': {
            description: 'Usuario creado exitosamente',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                    token: { type: 'string' }
                  }
                }
              }
            }
          },
          '409': {
            description: 'Email ya registrado',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
          }
        }
      }
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Iniciar sesión',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'juan@example.com' },
                  password: { type: 'string', format: 'password', example: 'miPassword123' },
                }
              }
            }
          }
        },
        responses: {
          '200': {
            description: 'Autenticación exitosa',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { $ref: '#/components/schemas/User' },
                    token: { type: 'string' }
                  }
                }
              }
            }
          },
          '401': {
            description: 'Credenciales inválidas',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
          }
        }
      }
    },
    '/api/spaces': {
      get: {
        tags: ['Spaces'],
        summary: 'Listar espacios disponibles',
        description: 'Filtros opcionales por tipo, capacidad mínima, y disponibilidad horaria.',
        parameters: [
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['office', 'meeting_room', 'desk'] } },
          { name: 'minCapacity', in: 'query', schema: { type: 'integer' } },
          { name: 'availableAt', in: 'query', schema: { type: 'string', format: 'date-time' }, description: 'ISO date. Requiere availableUntil.' },
          { name: 'availableUntil', in: 'query', schema: { type: 'string', format: 'date-time' }, description: 'ISO date. Requiere availableAt.' },
        ],
        responses: {
          '200': { description: 'Lista de espacios', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Space' } } } } },
          '400': { description: 'Parámetros inválidos', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      },
      post: {
        tags: ['Spaces'],
        summary: 'Crear espacio (admin)',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'type', 'capacity', 'pricePerHour'],
                properties: {
                  name: { type: 'string' },
                  type: { type: 'string', enum: ['office', 'meeting_room', 'desk'] },
                  capacity: { type: 'integer' },
                  pricePerHour: { type: 'integer' },
                }
              }
            }
          }
        },
        responses: {
          '201': { description: 'Espacio creado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Space' } } } },
          '401': { description: 'No autenticado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '403': { description: 'No autorizado (se necesita admin)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      }
    },
    '/api/spaces/{id}': {
      get: {
        tags: ['Spaces'],
        summary: 'Obtener espacio por ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': { description: 'Espacio encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Space' } } } },
          '404': { description: 'Espacio no encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      },
      put: {
        tags: ['Spaces'],
        summary: 'Actualizar espacio (admin)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  type: { type: 'string', enum: ['office', 'meeting_room', 'desk'] },
                  location: { type: 'string' },
                  capacity: { type: 'integer' },
                  pricePerHour: { type: 'integer' },
                }
              }
            }
          }
        },
        responses: {
          '200': { description: 'Espacio actualizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Space' } } } },
          '401': { description: 'No autenticado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '403': { description: 'No autorizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '404': { description: 'Espacio no encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      },
      delete: {
        tags: ['Spaces'],
        summary: 'Desactivar espacio (soft delete, admin)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': { description: 'Espacio desactivado', content: { 'application/json': { schema: { type: 'object', properties: { message: { type: 'string' }, space: { $ref: '#/components/schemas/Space' } } } } } },
          '401': { description: 'No autenticado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '403': { description: 'No autorizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      }
    },
    '/api/reservations': {
      post: {
        tags: ['Reservations'],
        summary: 'Crear reserva',
        description: 'Usa transacción Serializable con reintentos automáticos en caso de conflicto.',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['spaceId', 'startTime', 'endTime'],
                properties: {
                  spaceId: { type: 'integer', example: 1 },
                  startTime: { type: 'string', format: 'date-time', example: '2026-08-01T10:00:00Z' },
                  endTime: { type: 'string', format: 'date-time', example: '2026-08-01T12:00:00Z' },
                }
              }
            }
          }
        },
        responses: {
          '201': { description: 'Reserva creada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Booking' } } } },
          '401': { description: 'No autenticado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '404': { description: 'Usuario o espacio no encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '409': { description: 'Conflicto de horario', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      },
      get: {
        tags: ['Reservations'],
        summary: 'Listar reservas',
        description: 'Admin ve todas. Member ve solo las propias.',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'Lista de reservas', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Booking' } } } } },
          '401': { description: 'No autenticado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      }
    },
    '/api/reservations/{id}': {
      get: {
        tags: ['Reservations'],
        summary: 'Obtener reserva por ID',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': { description: 'Reserva encontrada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Booking' } } } },
          '401': { description: 'No autenticado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '403': { description: 'Sin permisos', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '404': { description: 'Reserva no encontrada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      }
    },
    '/api/reservations/{id}/cancel': {
      patch: {
        tags: ['Reservations'],
        summary: 'Cancelar reserva',
        description: 'Admin puede cancelar cualquier reserva. Member solo las propias.',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': { description: 'Reserva cancelada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Booking' } } } },
          '401': { description: 'No autenticado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '403': { description: 'Sin permisos', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '404': { description: 'Reserva no encontrada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      }
    },
    '/api/memberships': {
      get: {
        tags: ['Memberships'],
        summary: 'Listar membresías (admin)',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': { description: 'Lista de membresías', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Membership' } } } } },
          '401': { description: 'No autenticado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '403': { description: 'No autorizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      }
    },
    '/api/memberships/{userId}': {
      patch: {
        tags: ['Memberships'],
        summary: 'Actualizar membresía de un usuario (admin)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'userId', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['plan'],
                properties: {
                  plan: { type: 'string', enum: ['basic', 'premium', 'enterprise'] },
                }
              }
            }
          }
        },
        responses: {
          '200': { description: 'Membresía actualizada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Membership' } } } },
          '400': { description: 'Datos inválidos', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '401': { description: 'No autenticado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '403': { description: 'No autorizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '404': { description: 'Membresía no encontrada', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        }
      }
    },
  }
}
