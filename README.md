# WaitLess – Smart Queue and Appointment Management System

WaitLess is a full-stack web application that helps organizations and visitors manage appointments and digital queues in real time — reducing waiting times and keeping front desks organized.

---

## Tech Stack

### Frontend
- **HTML5** – semantic markup and accessible forms
- **CSS3** – custom dark SaaS design system with CSS variables, glassmorphism, and responsive layouts
- **Bootstrap 5.3.3** & **Bootstrap Icons 1.11.3** (CDN)
- **Google Fonts** – `Plus Jakarta Sans`, `Inter`, and `JetBrains Mono`
- **Chart.js 4.4.7** (CDN) – live analytics charts on the Owner and Admin dashboards
- **Vanilla JavaScript** – modular REST API and Socket.IO client (no React, Angular, or Vue)

### Backend
- **Node.js** & **Express.js 5** – HTTP server and REST API framework
- **MongoDB** & **Mongoose 9** – persistent database and schemas
- **Socket.IO** – real-time queue status and notification updates
- **bcryptjs** – secure password hashing
- **jsonwebtoken** – JWT authentication and role-based access control
- **helmet** & **cors** – HTTP security headers and cross-origin configuration
- **dotenv** – environment variable management

---

## Project Structure

```text
waitless/
├── frontend/
│   ├── index.html                    # Landing page with live DB stats
│   ├── login.html                    # Login page (email or phone + JWT)
│   ├── register.html                 # Registration (Customer or Org Owner)
│   ├── dashboard.html                # Customer dashboard (live token, search, notifications)
│   ├── organization.html             # Organization details, departments & services
│   ├── organization-dashboard.html   # Owner portal (KPIs, Chart.js, setup forms)
│   ├── booking.html                  # Guided booking with live slot availability
│   ├── queue.html                    # Real-time digital token tracker (Socket.IO)
│   ├── staff-dashboard.html          # Staff queue control desk (Call Next, Start, Complete)
│   ├── admin-dashboard.html          # Admin console (KPIs, charts, approvals, users, complaints)
│   ├── profile.html                  # Profile & password management
│   ├── appointment-history.html      # Searchable history with cancel support
│   └── assets/
│       ├── css/                      # Modular stylesheets (style, animations, auth, dashboard, booking, queue, organization)
│       ├── js/                       # api.js, socket.js, main.js, auth.js, dashboard.js, history.js, organization.js, booking.js, queue.js, owner.js, staff.js, admin.js
│       └── images/
│           └── waitless-mark.svg     # WaitLess logo & favicon
├── backend/
│   └── src/
│       ├── config/                   # env.js, db.js, socket.js
│       ├── controllers/              # Route handlers (auth, orgs, appointments, queue, notifications, complaints, admin, health)
│       ├── middleware/               # auth.js (JWT & RBAC), errorHandler.js
│       ├── models/                   # 9 Mongoose models (User, Organization, Department, Service, Counter, Appointment, QueueToken, Notification, Complaint)
│       ├── routes/                   # Express route modules mounted under /api
│       ├── services/                 # tokenService.js (atomic daily tokens & wait estimates)
│       ├── utils/                    # apiError.js, asyncHandler.js, validators.js
│       ├── app.js                    # Express app factory
│       ├── seed.js                   # Optional development seed script
│       └── server.js                 # HTTP + Socket.IO entry point
├── .env.example                      # Environment variable template (safe to commit)
├── .gitignore                        # Ignores .env, node_modules/, logs, OS/IDE files
├── package.json
├── package-lock.json
└── README.md
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or newer
- `npm` (included with Node.js)
- **MongoDB** running locally on `127.0.0.1:27017` **or** a [MongoDB Atlas](https://www.mongodb.com/atlas) connection string

---

## Setup Instructions

### 1. Clone the repository
```bash
git clone https://github.com/SravaniReddy7452/waitless.git
cd waitless
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Copy `.env.example` to `.env`:

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```bash
# macOS / Linux
cp .env.example .env
```

Open `.env` and update:
- `MONGODB_URI` – your local MongoDB URI or MongoDB Atlas connection string
- `JWT_SECRET` – uncomment and replace with a long random string (you can generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
- `CLIENT_URL` – origin where you serve the frontend (default: `http://127.0.0.1:5500`)

> **Security Note:** Never commit `.env` or `node_modules/`. Both are excluded by `.gitignore`.

### 4. Seed sample development data *(optional)*
Once MongoDB is running, populate sample organizations, departments, services, counters, and role accounts:

```bash
npm run seed
```

> Seed script is automatically disabled when `NODE_ENV=production`.
>
> **Sample dev accounts** (password: `ChangeMe123!`):
> - Admin: `admin@waitless.example`
> - Owner: `owner@waitless.example`
> - Staff: `staff@waitless.example`
> - Customer: `customer@waitless.example`

---

## Running the Application

### 1. Start the backend server (Express + MongoDB + Socket.IO)
```bash
npm run dev     # development mode (auto-restart with nodemon)
# or
npm start       # standard Node.js run
```

Verify the server and database connection at:
- `http://localhost:5000/api/health`

### 2. Serve the frontend
Open a second terminal (or use the **VS Code Live Server** extension on `frontend/index.html`):

```bash
npx serve frontend -l 5500
```

Then visit **`http://127.0.0.1:5500`** (or `http://localhost:5500`).

---

## API Route Groups

| Prefix | Description |
| --- | --- |
| `GET /api/health` | Server and MongoDB connection status |
| `GET /api/public/stats` | Live aggregate counts for the landing page |
| `/api/auth` | `POST /register`, `POST /login`, `GET /me`, `PATCH /profile`, `PATCH /password` |
| `/api/organizations` | List/filter approved orgs, details, owner overview & setup (departments, services, counters) |
| `/api/appointments` | Slot availability (`GET /slots`), booking (+ auto digital token), history, org schedule, cancel |
| `/api/queue` | Live token tracking, department queue, `call-next`, status transitions (`serving`, `completed`, `skipped`, `no_show`) |
| `/api/notifications` | List notifications, mark one or all as read |
| `/api/complaints` | Submit and view own complaints |
| `/api/admin` | Platform KPIs & 7-day trends, organization approvals, user list, complaint triage |

### Real-Time Socket.IO Events
- Client room subscriptions: `join:token`, `join:department`, `join:organization`
- Server broadcasts: `queue:updated`, `notification:new`

---

## Dependencies

| Package | Purpose |
| --- | --- |
| `express` | HTTP server and REST API routing |
| `mongoose` | MongoDB ODM and schema validation |
| `socket.io` | Real-time queue and notification updates |
| `bcryptjs` | Password hashing |
| `jsonwebtoken` | JWT signing and verification |
| `helmet` | HTTP security headers |
| `cors` | Cross-origin request handling |
| `dotenv` | Loads variables from `.env` |
| `nodemon` *(dev)* | Auto-restarts backend during development |
