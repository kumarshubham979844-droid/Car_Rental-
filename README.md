# Smart Car Rental Booking System (`SmartDrive`)

A full-stack web application built with **HTML, CSS, JavaScript**, **Node.js + Express.js**, **MySQL**, and **Razorpay Payment Gateway** supporting **English + Hindi (हिन्दी)** with separate **Customer** and **Admin** portals.

---

## Core Highlights (Major Project Pillars)

1. **Smart Availability System (No Double Booking)**
   - Uses atomic MySQL transactions with row-level `FOR UPDATE` locks on both the vehicle row and overlapping booking query (`pickup_date < new_return AND return_date > new_pickup`).
   - Abandoned unpaid checkouts automatically expire after `PENDING_HOLD_MINUTES` (default: 15 min) so cars are never permanently blocked.
2. **Secure Booking & Verified Razorpay Payments**
   - Rental fares and GST are calculated exclusively on the backend from authoritative database rates.
   - Bookings start in `pending` status and are promoted to `confirmed` **only** after constant-time `HMAC-SHA256` signature verification (`crypto.timingSafeEqual`) via `POST /api/payments/verify`.
   - Includes `POST /api/payments/webhook` with raw-body `x-razorpay-signature` verification for production deployments.
   - Supports **two modes**:
     - `PAYMENT_MODE=razorpay`: Real Razorpay Test/Live Checkout (`checkout.razorpay.com`).
     - `PAYMENT_MODE=demo`: Local sandbox modal that executes the exact same order creation and `HMAC-SHA256` signature verification flow without needing live API keys during college viva.
3. **Complete Speedi-Style Admin Dashboard**
   - KPI overview cards, pure-SVG Monthly Revenue chart (last 6 months), booking status breakdown, top-performing cars, and fuel distribution.
   - Add / Edit / Archive / Restore vehicles (supports local photo upload via `multer` or bundled studio presets).
   - Manage all booking statuses (blocks confirming unpaid bookings), inspect customer spend records, audit payment logs, and moderate customer reviews.

---

## Project Structure

```text
Smart-Car-Rental/
├── database/
│   └── schema.sql                 # MySQL schema (users, cars, bookings, payments, reviews)
├── backend/
│   ├── .env                       # Local environment config
│   ├── .env.example               # Template environment config
│   ├── package.json
│   ├── server.js                  # Express app, Helmet CSP, routes & static frontend serving
│   ├── config/
│   │   └── database.js            # MySQL connection pool (dateStrings enabled)
│   ├── middleware/
│   │   └── authMiddleware.js      # JWT authentication & Admin RBAC guard
│   ├── utils/
│   │   └── dateUtils.js           # Date validation & server-side GST fare calculator
│   ├── models/
│   │   ├── User.js
│   │   ├── Car.js
│   │   ├── Booking.js
│   │   ├── Payment.js
│   │   └── Review.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── carRoutes.js
│   │   ├── bookingRoutes.js
│   │   ├── paymentRoutes.js
│   │   ├── reviewRoutes.js
│   │   └── adminRoutes.js
│   └── scripts/
│       └── seed.js                # Seeds demo admin, customers, 8 cars, bookings & reviews
├── frontend/
│   ├── index.html                 # Customer home, search, date-wise availability & filters
│   ├── car-details.html           # Car specs, reserved dates, live fare calculator & Razorpay checkout
│   ├── bookings.html              # Booking history, printable receipt, retry payment & review form
│   ├── admin.html                 # Speedi-inspired Admin Dashboard
│   ├── css/
│   │   ├── styles.css
│   │   └── admin.css
│   ├── js/
│   │   ├── i18n.js                # English + Hindi bilingual dictionary & toggle
│   │   ├── api.js                 # Shared API client, formatters, toasts & payment modal
│   │   ├── auth.js                # Login/Register modal & header session UI
│   │   ├── customer.js
│   │   ├── car-details.js
│   │   ├── bookings.js
│   │   └── admin.js
│   └── images/                    # 6 bundled photorealistic studio car images (offline ready)
└── README.md
```

---

## Setup & Running Locally

### Prerequisites
- **Node.js** v18+ (https://nodejs.org)
- **MySQL** v8.0+ (or XAMPP / MySQL Workbench)

### 1. Import the MySQL Schema
In MySQL CLI or Workbench:
```sql
SOURCE d:/projects/car_rental/Smart-Car-Rental/database/schema.sql;
```
Or via terminal:
```bash
mysql -u root -p < database/schema.sql
```

### 2. Configure Environment Variables
Update `backend/.env` with your MySQL password and (optionally) your Razorpay Test Mode keys:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=smart_car_rental

# Use "demo" for local viva testing without live keys, or "razorpay" with real test keys
PAYMENT_MODE=demo
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

### 3. Install Dependencies, Seed Database & Start Server
```bash
cd Smart-Car-Rental/backend
npm install
npm run seed
npm start
```

Open in your browser:
- **Customer Website**: http://localhost:5000
- **Admin Dashboard**: http://localhost:5000/admin.html
- **API Health Check**: http://localhost:5000/api/health

---

## Seeded Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@smartcar.in` | `Admin@123` |
| **Customer** | `aarav@example.com` | `Customer@123` |
| **Customer (Hindi)** | `priya@example.com` | `Customer@123` |

---

## Key API Endpoints

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register customer account |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue JWT |
| `GET` | `/api/auth/me` | Auth | Current user profile |
| `PATCH` | `/api/auth/language` | Auth | Save English/Hindi preference |
| `GET` | `/api/cars` | Public | Search, filter & date-wise availability |
| `GET` | `/api/cars/:id` | Public | Car details, reserved ranges & reviews |
| `GET` | `/api/cars/:id/availability` | Public | Check overlap & calculate GST fare |
| `POST` | `/api/bookings` | Auth | Atomic booking hold (`FOR UPDATE` lock) |
| `GET` | `/api/bookings/my` | Auth | Customer booking history |
| `POST` | `/api/bookings/:id/cancel` | Auth | Cancel booking & release dates |
| `POST` | `/api/payments/create-order` | Auth | Create Razorpay/Demo order |
| `POST` | `/api/payments/verify` | Auth | Verify HMAC-SHA256 & confirm booking |
| `POST` | `/api/payments/webhook` | Razorpay | Raw-body webhook handler |
| `POST` | `/api/reviews` | Auth | Submit rating & review |
| `GET` | `/api/admin/stats` | Admin | KPIs, revenue chart & fleet metrics |
| `POST/PUT` | `/api/admin/cars` | Admin | Add or edit vehicle (with photo upload) |
| `PATCH` | `/api/admin/cars/:id/archive` | Admin | Soft archive / restore vehicle |
| `PATCH` | `/api/admin/bookings/:id/status` | Admin | Manage booking lifecycle |
| `GET` | `/api/admin/customers` | Admin | Customer records & spend |
| `GET` | `/api/admin/payments` | Admin | Payment audit logs |
| `DELETE` | `/api/admin/reviews/:id` | Admin | Moderate reviews |
