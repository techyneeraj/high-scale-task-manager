# High-Scale Collaborative Task & Project Management Platform

A production-style full-stack collaborative project management platform built with React, Node.js, Express, MongoDB, Redis, and Socket.IO.

## Project Structure

```
high-scale-task-manager/
├── client/                 # Frontend React Application (Vite)
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Full page views
│   │   ├── features/       # Redux slices and features
│   │   ├── store/          # Redux store configuration
│   │   ├── services/       # API clients (Axios)
│   │   ├── hooks/          # Custom React hooks
│   │   ├── routes/         # Router configuration
│   │   └── utils/          # Frontend helpers
│   ├── index.html
│   ├── vite.config.js
│   └── tailwind.config.js
│
├── server/                 # Backend Node.js Service (Express)
│   ├── src/
│   │   ├── config/         # Server and Database configurations
│   │   ├── models/         # Mongoose Schemas
│   │   ├── controllers/    # Route controllers (Thin layer)
│   │   ├── services/       # Core business logic
│   │   ├── repositories/   # Data Access layers
│   │   ├── routes/         # Express routing definitions (Versioned API)
│   │   ├── middleware/     # Reusable express middleware
│   │   ├── validators/     # Zod payload validators
│   │   ├── sockets/        # Socket.IO handlers
│   │   ├── utils/          # Error classes, response utilities
│   │   └── constants/      # App constants
│   ├── tests/              # Unit & Integration tests
│   └── package.json
│
├── docs/                   # Platform documentation
├── docker-compose.yml      # Multi-container local orchestration
└── README.md
```

## Quick Start (Local Setup)

### Prerequisites
- Node.js (v18+)
- MongoDB (Running locally or via Docker)
- Redis (Running locally or via Docker)

### Run Services with Docker Compose
```bash
docker-compose up --build
```

### Run Server Locally
1. Navigate to `/server`.
2. Copy `.env.example` to `.env` and fill values.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Run in development mode:
   ```bash
   npm run dev
   ```

### Run Client Locally
1. Navigate to `/client`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run Vite dev server:
   ```bash
   npm run dev
   ```
