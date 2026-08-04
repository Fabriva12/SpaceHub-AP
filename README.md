# SpaceHub API 🏢

REST + GraphQL API for managing coworking spaces, bookings, and memberships. Built with Node.js, Express, TypeScript, PostgreSQL (Prisma), and real-time GraphQL subscriptions over WebSocket.

---

## Features ✨

- **REST API** for auth, spaces, reservations, and memberships
- **GraphQL endpoint** at `/api/graphql` with interactive GraphiQL playground
- **Real-time subscriptions** (`reservationCreated`, `reservationCanceled`) over WebSocket
- **Swagger/OpenAPI docs** at `/api/docs`
- **Occupancy analytics** (per location, per type, revenue by period, top users)
- **Concurrency-safe bookings** using Serializable transactions with automatic retries
- **API test suite** with Bruno (`bru/` collection)

---

## Tech Stack 🛠️

- **Runtime:** Node.js
- **Framework:** Express.js
- **Language:** TypeScript
- **Database:** PostgreSQL
- **ORM:** Prisma
- **API:** REST + GraphQL (queries, mutations, subscriptions)
- **Real-time:** `graphql-ws` + `ws`
- **Testing:** Bruno CLI

---

## Prerequisites 📋

- Node.js v18+
- PostgreSQL running locally or via a remote connection
- A PostgreSQL database created for this project

---

## Getting Started 🚀

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment variables

Copy the example file and fill in your values:

```bash
cp .env.example .env
```

Open `.env` and update the variables:

```env
DATABASE_URL="postgresql://<user>:<password>@localhost:5432/<database_name>"
JWT_SECRET="your_secret_key"
PORT=3000
```

`JWT_SECRET` is the private key the server uses to sign tokens on login and verify them on every protected request. It should be a long, random string. You can generate a secure one with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 3. Run migrations

Make sure PostgreSQL is running, then apply the schema and generate the Prisma client:

```bash
npx prisma migrate dev --name init
```

This command creates the database (if it doesn't exist), creates all tables, and generates the Prisma client in one step.

> If your PostgreSQL user does not have `CREATE DATABASE` permissions, create the database manually first:
> ```bash
> psql -U <user> -c "CREATE DATABASE <database_name>;"
> ```
> Then run `npx prisma migrate dev --name init`.

### 4. Start the development server

```bash
npm run dev
```

The server will be available at `http://localhost:3000`:

| URL | Description |
|-----|-------------|
| `http://localhost:3000` | Health check (`{ status: 'ok', message: 'SpaceHub API is running' }`) |
| `http://localhost:3000/api/docs` | Swagger UI (OpenAPI docs) |
| `http://localhost:3000/api/graphql` | GraphiQL playground |
| `ws://localhost:3000/api/graphql` | GraphQL WebSocket (subscriptions) |

---

## Available Scripts 📜

| Script | Description |
|--------|-------------|
| `npm run dev` | Start server in development mode with hot reload |
| `npm run build` | Compile TypeScript to JavaScript |
| `npm start` | Start compiled production server |
| `npm run test:api` | Run the Bruno API test collection against the `Local` environment |

---

## API Endpoints 📡

### Health

| Method | Path | Description | Auth required |
|--------|------|-------------|---------------|
| `GET` | `/` | Health check | No |
| `GET` | `/api/docs` | Swagger UI (OpenAPI docs) | No |

### Auth

| Method | Path | Description | Auth required |
|--------|------|-------------|---------------|
| `POST` | `/api/auth/register` | Register a new user (returns JWT token) | No |
| `POST` | `/api/auth/login` | Log in and receive a JWT token | No |

### Spaces

| Method | Path | Description | Auth required |
|--------|------|-------------|---------------|
| `GET` | `/api/spaces` | List active spaces (supports filters, see below) | No |
| `GET` | `/api/spaces/:id` | Get a single space by ID | No |
| `POST` | `/api/spaces` | Create a new space | Admin |
| `PUT` | `/api/spaces/:id` | Update a space (partial updates allowed) | Admin |
| `DELETE` | `/api/spaces/:id` | Deactivate a space (soft delete) | Admin |

`GET /api/spaces` supports the following optional query parameters:

| Parameter | Type | Description |
|-----------|------|-------------|
| `type` | `office` \| `meeting_room` \| `desk` | Filter by space type |
| `minCapacity` | `integer` | Minimum capacity (`capacity >= value`) |
| `availableAt` | `ISO 8601` | Start of the availability window (requires `availableUntil`) |
| `availableUntil` | `ISO 8601` | End of the availability window (requires `availableAt`) |

When both `availableAt` and `availableUntil` are provided, spaces that are already booked (and not canceled) during that window are excluded.

### Bookings

| Method | Path | Description | Auth required |
|--------|------|-------------|---------------|
| `POST` | `/api/reservations` | Create a booking (conflict-safe, auto price calculation) | Member |
| `GET` | `/api/reservations` | List bookings (admin sees all, member sees own) | Member / Admin |
| `GET` | `/api/reservations/:id` | Get a single booking | Member / Admin |
| `PATCH` | `/api/reservations/:id/cancel` | Cancel a booking | Member / Admin |

> Creating a booking runs inside a `Serializable` transaction with automatic retries on conflict (`P2034`). If the space is already booked for that window, the API returns `409 Conflict`.

### Memberships

| Method | Path | Description | Auth required |
|--------|------|-------------|---------------|
| `GET` | `/api/memberships` | List all memberships (with user info) | Admin |
| `PATCH` | `/api/memberships/:userId` | Update a user's membership plan | Admin |

> Requests to protected endpoints must include an `Authorization: Bearer <token>` header.

---

## Authentication 🔐

Most endpoints require a JWT token. Here's the full flow:

**1. Register or log in to get a token:**

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "yourpassword"
}
```

The response includes a `token` field (valid for 7 days):

```json
{
  "user": { "id": 1, "name": "Jane Doe", "email": "user@example.com", "role": "member" },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**2. Include the token in subsequent requests:**

```http
GET /api/reservations
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

The token must be sent in the `Authorization` header using the `Bearer` scheme. Requests to protected endpoints without a valid token will receive a `401 Unauthorized` response.

---

## GraphQL 📊

A GraphQL endpoint is available at `/api/graphql` with an interactive GraphiQL playground (header editor enabled, so you can paste your `Authorization` token there).

**Queries:**

| Query | Description | Auth |
|-------|-------------|------|
| `spaces(type, minCapacity)` | List spaces with optional filters | Admin |
| `space(id)` | Get a single space by ID, including its bookings | Admin |
| `occupancyAnalytics(startDate, endDate, period)` | Occupancy, revenue, top users, memberships expiring soon | Admin |

**Example:**

```graphql
query {
  spaces(type: "desk", minCapacity: 4) {
    id
    name
    capacity
    pricePerHour
  }
}
```

The resolver reads the `Authorization: Bearer <token>` header (or the `authToken` connection param for subscriptions) and puts the current user in the resolver context. Queries require an **admin** role.

### Real-time Subscriptions 🔌

Connect to `ws://localhost:3000/api/graphql` over WebSocket (e.g. with the `graphql-ws` protocol) and subscribe:

| Subscription | Description |
|--------------|-------------|
| `reservationCreated(userId)` | Fires when a new booking is created. Optional `userId` filter. |
| `reservationUpdated` | Fires when a booking is updated |
| `reservationCanceled` | Fires when a booking is canceled |

Example subscription:

```graphql
subscription {
  reservationCreated {
    id
    startTime
    endTime
    status
    totalPrice
  }
}
```

> Subscriptions authenticate through the `authToken` connection parameter during the WebSocket handshake. An invalid token rejects the connection.

---

## Error Handling ⚠️

Errors are normalized through a central `errorHandler` middleware:

- **Known app errors** (`AppError` subclasses) → explicit status codes with controlled messages (`400`, `401`, `403`, `404`, `409`)
- **Prisma known errors** → mapped to HTTP statuses (e.g. `P2002` duplicate → `409`, `P2025` not found → `404`, `P2034` conflict → `409`)
- **Malformed JSON** → `400 Invalid JSON`
- **Anything else** → `500 Internal server error` (never exposes internal messages)

---

## Testing 🧪

The repo includes a **Bruno** collection in `bru/` covering auth, spaces, reservations (including the booking-conflict case), memberships, and error scenarios:

```bash
npm run test:api
```

You can also open the `bru/` folder with the [Bruno desktop app](https://www.usebruno.com) to run and inspect each request interactively.

---

## Data Model 🗄️

```
User ──── 1..* Booking *..1 ──── Space
  │
  └── 0..1 Membership
```

- **User** — `name`, `email` (unique), `password` (hashed with bcrypt), `role` (`member` | `admin`)
- **Space** — `name`, `type` (`office` | `meeting_room` | `desk`), `location`, `capacity`, `pricePerHour`, `isActive`
- **Booking** — `user`, `space`, `startTime`, `endTime`, `status` (`confirmed` | `canceled` | `pending`), `totalPrice` (Decimal)
- **Membership** — unique per user, `plan` (`basic` | `premium` | `enterprise`), `startDate`, `endDate`

---

## Project Structure 📁

```
src/
├── index.ts                  # Entry point: Express + REST + GraphQL + WebSocket
├── lib/
│   ├── prisma.ts             # Prisma client instance
│   ├── config.ts             # Environment config (PORT, JWT_SECRET)
│   ├── errors.ts             # AppError hierarchy (404, 409, 401, 403, 400)
│   ├── async-handler.ts      # Async route wrapper
│   └── swagger.ts            # OpenAPI 3.0 spec for Swagger UI
├── middleware/
│   ├── auth.middleware.ts    # JWT authentication + role authorization
│   └── error-handler.ts      # Centralized error mapping
├── routes/
│   ├── auth.routes.ts
│   ├── spaces.routes.ts
│   ├── reservations.routes.ts
│   └── memberships.routes.ts
├── services/
│   ├── booking.service.ts    # Booking creation with Serializable tx + retries
│   ├── space.service.ts      # Space queries with filters
│   └── analytics.service.ts  # Occupancy / revenue analytics
├── graphql/
│   ├── schema.graphql        # GraphQL type definitions
│   ├── resolvers.ts          # Query resolvers
│   ├── subscriptions.ts      # Subscription resolvers
│   └── pubsub.ts             # PubSub instance + event names
└── types/
    ├── index.ts              # Shared TypeScript types
    └── express.d.ts          # Express Request augmentation (req.user)
```
