# EventHive API

Backend API for event listings and ticket booking, built with Node.js, TypeScript, Express 5, and PostgreSQL (`pg`). It uses raw parameterized SQL; no ORM.

## Features

- Attendee/organizer signup and JWT login.
- Public event list, search, and details.
- Organizer-owned event create, update, and delete.
- Ticket booking, booking history, and cancellation.
- Seat checks, price calculation, database constraints, and transactions.

## Setup

Requires Node.js 22.x or 24.x and a PostgreSQL database such as Neon.

```bash
npm install
cp .env.example .env
npm run dev
```

Add your real database URL and private JWT secret to `.env`. Tables are created automatically when the server starts. Never commit `.env`.

Run checks/build:

```bash
npm run typecheck
npm run build
npm start
```

Environment placeholders are in [`.env.example`](./.env.example).

## API

Local URL: `http://localhost:5000` with the example environment settings. Protected routes use `Authorization: Bearer <JWT_TOKEN>`.

Success response: `{ "success": true, "message": "...", "data": {} }`

Validation errors may include `errors: [{ "field": "...", "message": "..." }]`.

| Method | Endpoint | Access | Body / query |
|---|---|---|---|
| POST | `/api/v1/auth/signup` | Public | `name`, `email`, `password`, optional `role` (`attendee` by default) |
| POST | `/api/v1/auth/login` | Public | `email`, `password`; returns JWT |
| POST | `/api/v1/events` | Organizer | `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` |
| GET | `/api/v1/events` | Public | Optional `?search=term` |
| GET | `/api/v1/events/:id` | Public | Returns event and organizer |
| PATCH | `/api/v1/events/:id` | Event owner | Any event fields; at least one required |
| DELETE | `/api/v1/events/:id` | Event owner | No body |
| POST | `/api/v1/bookings` | Authenticated | `event_id`, `tickets_booked` |
| GET | `/api/v1/bookings` | Authenticated | Returns caller's bookings |
| PATCH | `/api/v1/bookings/:id/cancel` | Booking owner | No body |

### Rules and errors

- Search is case-insensitive. Event creation sets `available_seats = total_seats`.
- Capacity updates subtract confirmed tickets; capacity cannot be lower than tickets sold.
- Booking requires a future event and enough seats. An organizer cannot book their own event.
- Booking total is ticket price × ticket count. Cancellation restores seats.
- Events with confirmed bookings cannot be deleted.
- Status codes: `200`, `201`, `400` invalid input/business rule, `401` not logged in, `403` forbidden, `404` not found, `409` conflict, `500` unexpected server error.

## Deploy (Render)

- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Set `DATABASE_URL`, `JWT_SECRET`, and `JWT_EXPIRES_IN` in Render's environment settings. Render supplies `PORT`.
- Do not upload `.env`.

Live URL: https://eventhive-assignment.onrender.com

## Interview video

Record answers to any two assignment questions (2–4 minutes each). Use Google Drive with “Anyone with the link” access or YouTube Unlisted.

Video URL: **Add before submission.**
