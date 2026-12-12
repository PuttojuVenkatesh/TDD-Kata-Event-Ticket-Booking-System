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

### Home page (Unauthenticated)

![Venu home page](screenshots/home.png)

### Client Dashboard — Event Discovery (Explore)

![Venu client event discovery](screenshots/client-explore.png)

### Client Dashboard — My Bookings

![Venu client bookings dashboard](screenshots/client-dashboard.png)

### Admin Dashboard — Admin Overview

![Venu admin overview dashboard](screenshots/admin-dashboard.png)

## Application Flow (End-to-End)

```mermaid
flowchart TD
    A[Visitor opens Venu] --> B{Authenticated?}
    B -- No --> C[Public Home / Explore Page]
    C -->|Sign up / Log in| D[Auth Modal: Register or Login]
    D -->|POST /api/auth/register or /login| E[JWT issued & stored in localStorage]
    E --> F{User Role?}
    B -- Yes --> F

    F -- user or admin --> G[Client Explore Dashboard: GET /api/events]
    G -->|Search / Category / Filters| H[Filtered Results: GET /api/events/search]
    G -->|Click Book tickets| I[Booking Modal: Select Ticket Count]
    H -->|Click Book tickets| I
    I -->|POST /api/events/:id/book| J[DB Transaction: Lock Event, Insert Booking, Decrement Seats]
    J --> K[Client My Bookings Dashboard: GET /api/bookings/me]
    K -->|Cancel before start| L[POST /api/bookings/:id/cancel: Mark Cancelled & Restore Seats]

    F -- admin --> M[Admin Overview Dashboard]
    M -->|+ Add an event| N[POST /api/events]
    M -->|Edit button| O[PUT /api/events/:id]
    M -->|+ Add seats button| P[POST /api/events/:id/add-seats]
    M -->|Delete button| Q[DELETE /api/events/:id]
```

### 1. Authentication & Session Flow

1. **Public Landing**: Unauthenticated users see the hero search bar, category browser, a sign-in prompt, and placeholder event cards (`ghost-grid`). Protected actions (`Search`, `Book tickets`, `My bookings`) open the authentication modal.
2. **Account Registration (`POST /api/auth/register`)**: Validates email format and password length (minimum 8 characters), hashes the password with `bcryptjs`, and creates a `user` account (admin privileges cannot be self-assigned via registration).
3. **Login (`POST /api/auth/login`)**: Verifies credentials and returns `{ user, token }` signed with `JWT_SECRET`. The frontend persists the token and user profile in `localStorage` and attaches `Authorization: Bearer <token>` to all `/api` requests.
4. **Admin Provisioning (`npm run db:seed-admin`)**: Admin accounts are provisioned via `scripts/seed-admin.js` using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.

### 2. Client Flow (Discovery, Booking & Cancellation)

1. **Event Discovery (`Explore`)**: Once signed in, the client fetches all upcoming events (`starts_at > NOW()`, ordered soonest first) via `GET /api/events` and renders **Featured experiences**, **Browse by category**, and **Upcoming events**.
2. **Search & Filtering (`GET /api/events/search`)**: Clients can filter by keyword (`name`), `category`, `venue`, date window (`from`, `to`), and price range (`min_price`, `max_price`), or click a category chip.
3. **Seat Availability States**: Each card reflects live availability — **Tickets available**, **Sold out** (`seats_available <= 0`), or **Event ended** (`starts_at <= NOW()`), disabling booking when unavailable.
4. **Ticket Reservation (`POST /api/events/:id/book`)**: Selecting **Book tickets** opens the booking modal with a live total (`ticket_price × tickets`). Submitting runs an atomic PostgreSQL transaction (`BEGIN` → `SELECT ... FOR UPDATE` → seat & start-time validation → insert `confirmed` booking → decrement `seats_available` → `COMMIT`), rolling back on oversell (`409 INSUFFICIENT_SEATS`) or past events (`409 EVENT_ALREADY_STARTED`).
5. **My Bookings Dashboard (`GET /api/bookings/me`)**: Displays the user's booking history (upcoming count, `confirmed` / `cancelled` badges, ticket counts, total prices, and timestamps).
6. **Booking Cancellation (`POST /api/bookings/:id/cancel`)**: Confirmed bookings for future events can be cancelled; the backend atomically marks the booking `cancelled` and restores `seats_available` on the event.

### 3. Admin Flow (Event & Inventory Management)

1. **Role-Guarded Access**: Users with `role = 'admin'` see the **Admin** tab in the header. Every admin API route enforces both JWT authentication and `requireAdmin` (`403 FORBIDDEN` for non-admin accounts).
2. **Admin Overview Metrics**: Summarizes live catalog health across four cards: **Upcoming events**, **Tickets available**, **Venues**, and **Categories**.
3. **Create & Edit Events (`POST /api/events`, `PUT /api/events/:id`)**: Admins create new events or update details (`event_code`, `name`, `venue`, `category`, `starts_at`, `ticket_price`, `seats_available`). Duplicate `event_code` values are rejected with `409 EVENT_CODE_ALREADY_EXISTS`.
4. **Inventory Top-Up (`POST /api/events/:id/add-seats`)**: Clicking `+` on any event row lets admins add seats to `seats_available`.
5. **Delete Events (`DELETE /api/events/:id`)**: Admins can remove unused events; events with existing bookings are protected by a foreign-key constraint (`ON DELETE RESTRICT`) and return `409 EVENT_HAS_BOOKINGS`.

## API Endpoints

- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/events`, `GET /api/events/search` (authenticated)
- `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats` (admin)
- `POST /api/events/:id/book` (authenticated)
- `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` (authenticated)
- `GET /healthz`

Event fields: `event_code`, `name`, `venue`, `category` (`concert`, `conference`, `workshop`, `sports`, `theatre`, `other`), `starts_at` (ISO 8601), `ticket_price`, and `seats_available`.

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
