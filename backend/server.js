require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { testConnection } = require('./config/database');
const Booking = require('./models/Booking');

const authRoutes = require('./routes/authRoutes');
const carRoutes = require('./routes/carRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = Number(process.env.PORT || 5000);

// Security headers (configured to allow Razorpay checkout scripts and inline styles/images)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://checkout.razorpay.com'],
        frameSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
        connectSrc: ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:']
      }
    },
    crossOriginEmbedderPolicy: false
  })
);

const isServerless = Boolean(process.env.VERCEL);

const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors(
    allowedOrigins.length > 0
      ? {
          origin(origin, cb) {
            if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
            const err = new Error('Not allowed by CORS');
            err.status = 403;
            return cb(err);
          },
          credentials: true
        }
      : undefined
  )
);

// Mount Razorpay webhook BEFORE express.json() so raw body signature verification works
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), paymentRoutes.webhookHandler);

// Parse JSON and URL-encoded bodies
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limit sensitive auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' }
});

// API Health check
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'Smart Car Rental Booking System API',
    timestamp: new Date().toISOString(),
    payment_mode: (process.env.PAYMENT_MODE || 'demo').toLowerCase()
  });
});

// Database connectivity check (no sensitive details exposed)
app.get('/api/health/db', async (_req, res) => {
  try {
    await testConnection();
    return res.json({ success: true, database: 'connected' });
  } catch {
    return res.status(503).json({ success: false, database: 'disconnected' });
  }
});

// API Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/cars', carRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);

// Uploaded car images (Vercel serverless uses writable /tmp)
const uploadsRoot = isServerless ? path.join('/tmp', 'uploads') : path.join(__dirname, 'uploads');
app.use('/uploads', express.static(uploadsRoot));

// Serve Frontend Static Assets
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

// Clean friendly routes for multi-page frontend
app.get('/cars/:id', (_req, res) => {
  res.sendFile(path.join(frontendDir, 'car-details.html'));
});
app.get('/bookings', (_req, res) => {
  res.sendFile(path.join(frontendDir, 'bookings.html'));
});
app.get('/admin', (_req, res) => {
  res.sendFile(path.join(frontendDir, 'admin.html'));
});

// 404 for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

// Central error handler (hide internal 500 error details in production)
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  const status = err.status || (err.name === 'MulterError' ? 400 : 500);
  const isProd = process.env.NODE_ENV === 'production' || isServerless;
  res.status(status).json({
    success: false,
    message: status >= 500 && isProd ? 'Internal server error.' : (err.message || 'Internal server error.')
  });
});

// Periodic cleanup of expired pending payment holds (local server only)
if (!isServerless) {
  setInterval(() => {
    Booking.expireStalePending().catch(() => {});
  }, 5 * 60 * 1000);
}

// Boot Server
async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes('change_this')) {
    console.warn('[Warning] JWT_SECRET is weak or default. Set a strong secret in backend/.env for production.');
  }

  try {
    await testConnection();
  } catch (err) {
    console.error('[DB] Failed to connect to MySQL:', err.message);
    console.error('[DB] Make sure MySQL is running, database/schema.sql is imported, and backend/.env matches your credentials.');
  }

  app.listen(PORT, () => {
    console.log(`========================================================`);
    console.log(`  Smart Car Rental Booking System running at:`);
    console.log(`  Customer App : http://localhost:${PORT}`);
    console.log(`  Admin Panel  : http://localhost:${PORT}/admin.html`);
    console.log(`  Payment Mode : ${(process.env.PAYMENT_MODE || 'demo').toUpperCase()}`);
    console.log(`========================================================`);
  });
}

if (require.main === module && !isServerless) {
  startServer();
}

module.exports = app;
