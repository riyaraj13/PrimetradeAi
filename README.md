# PrimeTrade API — Backend Intern Assignment

A production-ready REST API with JWT authentication, role-based access control (RBAC), and a full-featured React frontend dashboard.

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Runtime | Node.js 18+ |
| Framework | Express.js |
| Database | MongoDB (Mongoose ODM) |
| Auth | JWT (access + refresh tokens) |
| Validation | express-validator |
| Docs | Swagger UI (OpenAPI 3.0) |
| Frontend | React + Vite |
| Testing | Jest + Supertest |

---

## Quick Start

### Prerequisites
- Node.js 18+
- MongoDB running locally (`mongod`) or a MongoDB Atlas URI

### 1. Clone & install

```bash
git clone https://github.com/your-username/primetrade-api
cd primetrade-api

# Backend
cd backend
cp .env.example .env
# Edit .env — set MONGODB_URI, JWT_SECRET, etc.
npm install
npm run dev
# → http://localhost:5000

# Frontend (new terminal)
cd ../frontend
npm install
npm run dev
# → http://localhost:3000
```

### 2. API Docs
Open [http://localhost:5000/api-docs](http://localhost:5000/api-docs) for interactive Swagger UI.

### 3. Run tests
```bash
cd backend
npm test
```

---

## API Endpoints (v1)

### Auth — `/api/v1/auth`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/register` | — | Register new user |
| POST | `/login` | — | Login, get JWT tokens |
| POST | `/refresh` | — | Refresh access token |
| GET | `/me` | ✅ User | Get own profile |
| PUT | `/me` | ✅ User | Update own profile |

### Tasks — `/api/v1/tasks`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | ✅ User | List tasks (own; admin sees all) |
| POST | `/` | ✅ User | Create task |
| GET | `/:id` | ✅ User | Get single task |
| PUT | `/:id` | ✅ User | Update task |
| DELETE | `/:id` | ✅ User | Delete task |
| GET | `/stats` | ✅ Admin | Task statistics |

### Admin — `/api/v1/admin`
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/dashboard` | ✅ Admin | System stats |
| GET | `/users` | ✅ Admin | List all users |
| PUT | `/users/:id/role` | ✅ Admin | Change user role |
| PUT | `/users/:id/status` | ✅ Admin | Toggle active status |

---

## Database Schema

### User
```
_id, name, email (unique), password (hashed), role (user|admin),
isActive, lastLogin, refreshToken, createdAt, updatedAt
```

### Task
```
_id, title, description, status (todo|in_progress|done),
priority (low|medium|high), dueDate, tags[], owner (→ User),
createdAt, updatedAt
```

---

## Security Practices
- Passwords hashed with **bcrypt (12 rounds)**
- **JWT** access tokens (7d) + refresh tokens (30d)
- Input sanitized with **express-mongo-sanitize** (NoSQL injection prevention)
- **express-validator** for all input validation + HTML escaping
- **Helmet** security headers
- **Rate limiting**: 100 req/15min global; 10 req/15min on auth routes
- Secrets via environment variables only — nothing hardcoded
- Password field never returned in API responses (`select: false`)

---

## Scalability Note

See `SCALABILITY.md` for full breakdown. Short version:
- Stateless JWT → horizontal scaling behind load balancer
- MongoDB indexes on `owner + status`, `owner + createdAt`
- Connection pooling configured (`maxPoolSize: 10`)
- Modular route/controller structure — add new entities in minutes
- Redis caching layer can be dropped in for `/tasks` list endpoints
- Docker-ready: add `Dockerfile` + `docker-compose.yml` for containerisation

---

## Project Structure

```
backend/
├── src/
│   ├── app.js              # Express app + middleware wiring
│   ├── config/
│   │   ├── database.js     # MongoDB connection
│   │   └── swagger.js      # OpenAPI spec
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── taskController.js
│   │   └── adminController.js
│   ├── middleware/
│   │   ├── auth.js         # JWT protect + RBAC authorize
│   │   └── errorHandler.js
│   ├── models/
│   │   ├── User.js
│   │   └── Task.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── tasks.js
│   │   └── admin.js
│   ├── utils/
│   │   ├── jwt.js
│   │   └── response.js
│   └── validators/
│       └── index.js
└── tests/
    └── api.test.js

frontend/
├── src/
│   ├── pages/
│   │   ├── AuthPage.jsx    # Login + Register
│   │   ├── Dashboard.jsx   # Task CRUD dashboard
│   │   └── AdminPage.jsx   # Admin user management
│   ├── components/
│   │   └── TaskModal.jsx
│   ├── hooks/
│   │   └── useAuth.jsx     # Auth context
│   └── utils/
│       └── api.js          # Axios client + interceptors
```
