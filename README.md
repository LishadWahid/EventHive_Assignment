# EventHive API

A modular Event & Ticket Booking backend built with Node.js, TypeScript, Express 5 and PostgreSQL (`pg`). No ORM is used.

## Features
- Attendee and organizer signup/login with bcrypt and JWT
- Public event listing, search and detail
- Organizer-owned event create/update/delete
- Ticket booking with transaction-safe seat inventory
- Booking history and cancellation with seat restoration
- Simple input checks and centralized error responses

## Requirements
- Node.js 22.x or 24.x
- PostgreSQL database (Neon, Supabase, Aiven or local)

## Setup
```bash
npm install
cp .env.example .env
# Update DATABASE_URL and JWT_SECRET in .env
npm run dev
```

Build and run:
```bash
npm run typecheck
npm run build
npm start
```

The tables and indexes are created automatically when the server starts.

## Beginner guide (বাংলায়)

এই project-এ কাজের flow হলো:

`Route → Controller (input checks) → Service → PostgreSQL`

### কোন ফাইল কী করে

- `src/server.ts`: database চালু করে, তারপর Express server listen করায়।
- `src/app.ts`: Express app, JSON parsing, public root route, API routes এবং error handler এক জায়গায় জোড়া দেয়।
- `src/config/index.ts`: `.env` থেকে `PORT`, `DATABASE_URL` ও JWT secret পড়ে। Database URL বা secret না থাকলে server শুরু হতে দেয় না।
- `src/Db/index.ts`: `pg` Pool তৈরি করে এবং users, events, bookings table/index তৈরি করে।
- `src/modules/*/*.routes.ts`: URL এবং HTTP method-কে controller-এর সঙ্গে যুক্ত করে।
- `src/modules/*/*.controller.ts`: request body/URL পড়ে, `if` দিয়ে input পরীক্ষা করে, service call করে এবং নির্দিষ্ট JSON response পাঠায়।
- `src/utils/sendResponse.ts`: তোমার আগের project-এর মতো controller থেকে একই success-response format পাঠায়।
- `src/modules/*/*.service.ts`: মূল নিয়ম—login, event ownership, seat হিসাব, booking/cancellation—এবং parameterized SQL query রাখে।
- `src/middleware/auth.middleware.ts`: JWT পড়ে `req.user` তৈরি করে; প্রয়োজন হলে role যাচাই করে।
- `src/middleware/error.middleware.ts` ও `src/utils/AppError.ts`: error-কে এক জায়গা থেকে নির্দিষ্ট HTTP status ও JSON format-এ পাঠায়।
- `src/types/express.d.ts`: strict TypeScript-এ `req.user` property-র type যোগ করে।

### Request কীভাবে চলে

উদাহরণ: `POST /api/v1/bookings`

1. `booking.routes.ts` request-টিকে login-চাওয়া route হিসেবে চেনে।
2. `auth.middleware.ts` Authorization header-এর JWT যাচাই করে।
3. `booking.controller.ts` body থেকে `event_id` ও `tickets_booked` নেয়।
4. `booking.controller.ts`-এর `if` checks দেখে দুটোই positive integer কি না।
5. `booking.service.ts` transaction-এর মধ্যে event lock করে, seat ও event date পরীক্ষা করে, price হিসাব করে, seat কমায় এবং booking তৈরি করে।
6. Controller `201` status-সহ `{ success, message, data }` response পাঠায়।

### Feature-গুলো সহজভাবে

- **Auth:** signup-এ password bcrypt hash হয়; login-এ password মিলে গেলে JWT ফেরত আসে।
- **Events:** organizer event তৈরি করতে পারে; সবাই event দেখতে/search করতে পারে; শুধু নিজের event update/delete করা যায়।
- **Bookings:** attendee বা organizer অন্যের event book করতে পারে; নিজের event book করতে পারে না। Booking/cancel transaction হওয়ায় seat হিসাব একসঙ্গে নিরাপদে update হয়।
- **Errors:** invalid input, unauthorized, forbidden ও not-found—প্রতিটি error-এর জন্য নির্দিষ্ট status code এবং response format আছে।

### Local run

1. `cp .env.example .env` চালিয়ে `.env` তৈরি করুন।
2. `.env`-এ আসল PostgreSQL `DATABASE_URL` এবং private `JWT_SECRET` দিন। Placeholder দিয়ে server/database চালু হবে না।
3. PostgreSQL database চালু/accessible আছে নিশ্চিত করুন।
4. `npm install` এবং `npm run dev` চালান।
5. `http://localhost:5000/` খুলে root response দেখুন। API চলবে, তবে database connection সফল না হলে server startup-ই বন্ধ হবে।

`.env` কখনো GitHub-এ push করবেন না। `.gitignore`-এ এটি ignore করা আছে।

## Environment
```env
PORT=5000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=verify-full
JWT_SECRET=use_a_long_random_secret
JWT_EXPIRES_IN=7d
```

## Base URL
Local: `http://localhost:5000`

Live deployment URL: add your deployed Render/Railway/Vercel URL here.

## API documentation

All success responses use `{ "success": true, "message": "...", "data": ... }`.
Errors use `{ "success": false, "message": "..." }`; validation errors also include an `errors` array.
Protected routes accept `Authorization: Bearer <token>` or `Authorization: <token>`.

| # | Method | Endpoint | Access |
|---|---|---|---|
| 1 | POST | `/api/v1/auth/signup` | Public |
| 2 | POST | `/api/v1/auth/login` | Public |
| 3 | POST | `/api/v1/events` | Organizer |
| 4 | GET | `/api/v1/events?search=...` | Public |
| 5 | GET | `/api/v1/events/:id` | Public |
| 6 | PATCH | `/api/v1/events/:id` | Owning organizer |
| 7 | DELETE | `/api/v1/events/:id` | Owning organizer |
| 8 | POST | `/api/v1/bookings` | Authenticated |
| 9 | GET | `/api/v1/bookings` | Authenticated |
| 10 | PATCH | `/api/v1/bookings/:id/cancel` | Booking owner |

### 1. Signup
`POST /api/v1/auth/signup`
```json
{ "name": "Sarah Connor", "email": "sarah@eventhive.com", "password": "securePassword123", "role": "organizer" }
```
`role` is optional and defaults to `attendee`. Returns 201. Duplicate email returns 409.

### 2. Login
`POST /api/v1/auth/login`
```json
{ "email": "sarah@eventhive.com", "password": "securePassword123" }
```
Returns `{ "token": "...", "user": { "id": 1, "name": "...", "email": "...", "role": "organizer" } }` in `data`.

### 3. Create event
`POST /api/v1/events` (organizer token)
```json
{ "title": "TypeScript Advanced Architecture", "description": "Deep dive into TS.", "category": "tech", "date": "2027-01-10T10:00:00.000Z", "location": "Dhaka Tech Hub", "total_seats": 50, "price": 1500 }
```
`available_seats` is initialized from `total_seats`; `organizer_id` comes from the JWT.

### 4. List/search events
`GET /api/v1/events` or `GET /api/v1/events?search=TypeScript`. Search is case-insensitive over title and description. Empty list returns `data: []`.

### 5. Event detail
`GET /api/v1/events/:id`. Includes nested `organizer` with `id`, `name`, and `email`.

### 6. Update event
`PATCH /api/v1/events/:id` (owning organizer). At least one of `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` is required. Reducing capacity below confirmed tickets returns 400. Existing booking prices do not change.

### 7. Delete event
`DELETE /api/v1/events/:id` (owning organizer). Events with confirmed bookings cannot be deleted. Success data is `null`.

### 8. Book tickets
`POST /api/v1/bookings`
```json
{ "event_id": 1, "tickets_booked": 2 }
```
Organizer cannot book their own event. Booking, price calculation and seat decrement run in a database transaction.

### 9. My bookings
`GET /api/v1/bookings` (authenticated). Returns only the current user's bookings, newest first, with nested event summary.

### 10. Cancel booking
`PATCH /api/v1/bookings/:id/cancel` (booking owner). A cancellation restores the seats in a transaction. Already cancelled returns 409.

## Important implementation notes
- Every user-provided SQL value is passed as a parameter (`$1`, `$2`, ...).
- Hosted PostgreSQL connections use `sslmode=verify-full` to verify the server certificate and hostname.
- Dynamic event update uses a strict allowlist for column names; values remain parameterized.
- Booking and cancellation use transactions and row locks to protect seat inventory.
- Password hashes are never included in API responses.
- Never commit `.env` to GitHub.

## Interview video
Add your Google Drive (Anyone with the link) or YouTube (Unlisted) interview video URL here.

## Deployment
Deploy the API on Render/Railway and connect a hosted PostgreSQL database. Set `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `PORT` in the hosting provider's environment settings; do not upload `.env`.

- Build command: `npm install && npm run build`
- Start command: `npm start`
- After deploy, test `GET /` and the API endpoints using the public deployment URL. Add that URL above.
