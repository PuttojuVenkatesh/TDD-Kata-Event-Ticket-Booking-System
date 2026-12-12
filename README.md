# Event Ticket Booking System

REST API built with Node.js, Express, and PostgreSQL. Neon is supported through `DATABASE_URL`.

## Project Overview

Event Ticket Booking System is a full-stack event discovery and reservation application.

- Users can register, log in, search future events, and book tickets.
- Admin users can create, update, delete, and add seats to events.
- Backend: Node.js, Express, PostgreSQL
- Frontend: React, Vite
- Database hosting: Neon PostgreSQL

## Prerequisites

- Node.js 22.12 or newer
- npm
- A PostgreSQL database, such as Neon

## Backend Setup

1. Install dependencies:

```bash
npm install
```

2. Create the environment file:

```bash
cp .env.example .env
```

3. Set `DATABASE_URL`, `JWT_SECRET`, and optional `PORT` in `.env`. `JWT_SECRET` must contain at least 32 characters.

4. Apply database migrations:

```bash
npm run db:migrate
```

5. Optionally provision an admin:

```bash
npm run db:seed-admin
```

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` before running the seed command.

6. Start the backend:

```bash
npm start
```

The API runs on `http://localhost:3000` by default.

## Frontend Setup

In a second terminal:

```text
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`. Vite forwards `/api` requests to the backend on port 3000.

## Screenshots

### Home page

![Venu home page](screenshots/home.png)

## API Endpoints

- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/events`, `GET /api/events/search` (authenticated)
- `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats` (admin)
- `POST /api/events/:id/book` (authenticated)
- `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` (authenticated)
- `GET /healthz`

Event fields: `event_code`, `name`, `venue`, `category` (`concert`, `conference`, `sports`, `theatre`, `other`), `starts_at` (ISO 8601), `ticket_price`, and `seats_available`.

Search supports `name`, `venue`, `category`, `from`, `to`, `min_price`, and `max_price`.

All authenticated endpoints use `Authorization: Bearer <token>`. User registration cannot assign an admin role.

## Test Report

Backend test suite:

```text
npm test
9 tests passed
0 tests failed
```

Frontend test suite:

```text
cd frontend
npm test
11 tests passed
0 tests failed

npm run build
Build completed successfully
```

## My AI Usage

I used GitHub Copilot in VS Code with the Copilot SDK as an AI coding assistant.

- Used it to investigate the booking failure and identify a PostgreSQL parameter type conflict.
- Used it to apply the targeted SQL fix and add/adjust test assertions.
- Used it to prepare repository documentation, commit narration, and submission setup.
- Used it to help capture and verify the running frontend.

AI assistance accelerated debugging and repository preparation. I reviewed the changes, ran tests, and verified the backend health endpoint before documenting the fix.
