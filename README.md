# EN2H Booking Platform

## Project Overview

This project is a full-stack booking platform built with Vite, React, and an Express API backend. It simulates a NestJS-style backend and stores persistent data in a local JSON file. The app includes authentication, service listings, booking management, and request logging.

## Installation Steps

**Prerequisites:** Node.js 18+ and npm.

1. Clone the repository.
2. From the project root, install dependencies:
   ```bash
   npm install
   ```

## Environment Variables

Create a `.env` file in the project root if you want to override defaults.

Required environment variables:

- `GEMINI_API_KEY` - Used as the JWT signing secret and authentication key in this app.

Optional environment variables:

- `NODE_ENV=production` - Enables production mode and serves built static assets.

Example `.env`:

```env
GEMINI_API_KEY=your-secret-key
NODE_ENV=development
```

## Database Setup

This project uses a local JSON-backed datastore under the `data/` directory.

- The file `data/db.json` is created automatically on first run.
- Data includes users, services, bookings, and logs.
- No external database server is required.

## Running the Application

### Development

```bash
npm run dev
```

Then open `http://localhost:3000` in your browser.

### Production Build

```bash
npm run build
npm start
```

The backend listens on port `3000` by default.

## Running Migrations

This repository does not use a database migration system.

- Data persistence is handled through the local JSON file store.
- There are no SQL migration scripts to run.

## API Documentation

### Health

- `GET /api-health`
  - Response: `{ status: "ok", framework: "Express (Simulating NestJS)", database: "SQLite File Store" }`

### Authentication

- `POST /api/auth/register`
  - Request body: `{ email, password, name }`
  - Registers a new user and returns access/refresh tokens.

- `POST /api/auth/auth/login`
  - Request body: `{ email, password }`
  - Returns access/refresh tokens.

- `POST /api/auth/refresh`
  - Request body: `{ refreshToken }`
  - Returns refreshed access/refresh tokens.

### Logs

- `GET /api/logs`
  - Returns API log entries.

- `POST /api/logs/clear`
  - Clears saved logs.

## Assumptions Made

- The app runs locally and stores data in a JSON file rather than a production database.
- `GEMINI_API_KEY` doubles as the JWT secret for token signing and verification.
- The authentication flow is simplified for demo purposes.
- No migrations are needed since the app uses a file-based datastore.

## Future Improvements

- Add proper database support (SQLite, PostgreSQL, MySQL).
- Implement full booking and service CRUD API endpoints.
- Add rate limiting and stronger password hashing with salt.
- Add tests for API endpoints and database behavior.
- Add OpenAPI / Swagger documentation.
