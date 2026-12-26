const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { pool } = require('../config/database');
const Car = require('../models/Car');
const Booking = require('../models/Booking');
const User = require('../models/User');
const Payment = require('../models/Payment');
const Review = require('../models/Review');
const { authenticate, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

// Configure image upload directory (Vercel serverless filesystem is read-only outside /tmp)
const uploadBase = process.env.VERCEL
  ? path.join('/tmp', 'uploads')
  : path.join(__dirname, '..', 'uploads');
const uploadDir = path.join(uploadBase, 'cars');
try {
  fs.mkdirSync(uploadDir, { recursive: true });
} catch (err) {
  console.warn('[Upload Dir Warning]', err.message);
}

const MIME_EXT_MAP = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = MIME_EXT_MAP[file.mimetype] || '.jpg';
    const safeName = `car-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    cb(null, safeName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (Object.prototype.hasOwnProperty.call(MIME_EXT_MAP, file.mimetype)) cb(null, true);
    else cb(new Error('Only JPG, PNG, and WEBP images are allowed.'));
  }
});

// Protect all admin routes
router.use(authenticate, requireAdmin);

// GET /api/admin/stats - KPI cards, monthly revenue trend, booking status & top cars
router.get('/stats', async (_req, res, next) => {
  try {
    await Booking.expireStalePending();

    const [[carStats]] = await pool.execute(`
      SELECT
        COUNT(*) AS total_cars,
        SUM(CASE WHEN is_archived = 0 THEN 1 ELSE 0 END) AS active_cars,
        SUM(CASE WHEN is_archived = 1 THEN 1 ELSE 0 END) AS archived_cars
      FROM cars
    `);

    const [[bookingStats]] = await pool.execute(`
      SELECT
        COUNT(*) AS total_bookings,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_bookings,
        SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed_bookings,
        SUM(CASE WHEN status = 'ongoing' THEN 1 ELSE 0 END) AS ongoing_bookings,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_bookings,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_bookings
      FROM bookings
    `);

    const [[revenueStats]] = await pool.execute(`
      SELECT
        COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) AS total_revenue,
        COUNT(CASE WHEN status = 'paid' THEN 1 END) AS successful_payments,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) AS failed_payments
      FROM payments
    `);

    const [[customerStats]] = await pool.execute(`
      SELECT COUNT(*) AS total_customers FROM users WHERE role = 'customer'
    `);

    const [[reviewStats]] = await pool.execute(`
      SELECT COUNT(*) AS total_reviews, COALESCE(AVG(rating), 0) AS avg_rating FROM reviews
    `);

    // Monthly revenue for last 6 months
    const [monthlyRevenue] = await pool.execute(`
      SELECT
        DATE_FORMAT(paid_at, '%Y-%m') AS month_key,
        DATE_FORMAT(paid_at, '%b %Y') AS month_label,
        COALESCE(SUM(amount), 0) AS revenue,
        COUNT(*) AS payments_count
      FROM payments
      WHERE status = 'paid'
        AND paid_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      GROUP BY month_key, month_label
      ORDER BY month_key ASC
    `);

    // Top rented cars
    const [topCars] = await pool.execute(`
      SELECT
        c.id,
        c.name,
        c.brand,
        c.category,
        c.image_url,
        COUNT(b.id) AS bookings_count,
        COALESCE(SUM(CASE WHEN b.payment_status = 'paid' THEN b.total_amount ELSE 0 END), 0) AS revenue
      FROM cars c
      LEFT JOIN bookings b ON b.car_id = c.id AND b.status IN ('confirmed', 'ongoing', 'completed')
      WHERE c.is_archived = 0
      GROUP BY c.id
      ORDER BY revenue DESC, bookings_count DESC
      LIMIT 5
    `);

    // Fuel type distribution
    const [fuelDistribution] = await pool.execute(`
      SELECT fuel_type, COUNT(*) AS count
      FROM cars
      WHERE is_archived = 0
      GROUP BY fuel_type
      ORDER BY count DESC
    `);

    return res.json({
      success: true,
      kpis: {
        total_cars: Number(carStats.total_cars || 0),
        active_cars: Number(carStats.active_cars || 0),
        archived_cars: Number(carStats.archived_cars || 0),
        total_bookings: Number(bookingStats.total_bookings || 0),
        pending_bookings: Number(bookingStats.pending_bookings || 0),
        confirmed_bookings: Number(bookingStats.confirmed_bookings || 0),
        ongoing_bookings: Number(bookingStats.ongoing_bookings || 0),
        completed_bookings: Number(bookingStats.completed_bookings || 0),
        cancelled_bookings: Number(bookingStats.cancelled_bookings || 0),
        total_revenue: Number(revenueStats.total_revenue || 0),
        successful_payments: Number(revenueStats.successful_payments || 0),
        failed_payments: Number(revenueStats.failed_payments || 0),
        total_customers: Number(customerStats.total_customers || 0),
        total_reviews: Number(reviewStats.total_reviews || 0),
        avg_rating: Number(Number(reviewStats.avg_rating || 0).toFixed(1))
      },
      monthly_revenue: monthlyRevenue.map((r) => ({
        month_key: r.month_key,
        month_label: r.month_label,
        revenue: Number(r.revenue),
        payments_count: Number(r.payments_count)
      })),
      top_cars: topCars.map((r) => ({
        ...r,
        bookings_count: Number(r.bookings_count),
        revenue: Number(r.revenue)
      })),
      fuel_distribution: fuelDistribution.map((r) => ({
        fuel_type: r.fuel_type,
        count: Number(r.count)
      }))
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/cars - All cars including archived
router.get('/cars', async (req, res, next) => {
  try {
    const search = req.query.search ? String(req.query.search) : '';
    const cars = await Car.findAll({ search, includeArchived: true, sort: 'featured' });
    return res.json({ success: true, count: cars.length, cars });
  } catch (err) {
    next(err);
  }
});

function validateCarPayload(body) {
  const required = ['name', 'brand', 'model_year', 'registration_number', 'category', 'fuel_type', 'transmission', 'seating_capacity', 'price_per_day'];
  for (const field of required) {
    if (body[field] === undefined || body[field] === null || String(body[field]).trim() === '') {
      return `${field.replace(/_/g, ' ')} is required.`;
    }
  }
  const price = Number(body.price_per_day);
  if (Number.isNaN(price) || price <= 0) return 'Price per day must be greater than 0.';
  const seats = Number(body.seating_capacity);
  if (Number.isNaN(seats) || seats < 2 || seats > 15) return 'Seating capacity must be between 2 and 15.';
  const year = Number(body.model_year);
  if (Number.isNaN(year) || year < 2005 || year > new Date().getFullYear() + 1) return 'Please enter a valid model year.';
  return null;
}

// POST /api/admin/cars - Add new car
router.post('/cars', upload.single('image'), async (req, res, next) => {
  try {
    const error = validateCarPayload(req.body || {});
    if (error) return res.status(400).json({ success: false, message: error });

    const image_url = req.file
      ? `/uploads/cars/${req.file.filename}`
      : (req.body.image_url && String(req.body.image_url).trim()) || '/images/car-creta.jpg';

    const car = await Car.create({ ...req.body, image_url });
    return res.status(201).json({
      success: true,
      message: 'Car added to fleet successfully.',
      car
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'A car with this registration number already exists.' });
    }
    next(err);
  }
});

// PUT /api/admin/cars/:id - Update car details
router.put('/cars/:id', upload.single('image'), async (req, res, next) => {
  try {
    const carId = Number(req.params.id);
    const existing = await Car.findById(carId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    const error = validateCarPayload(req.body || {});
    if (error) return res.status(400).json({ success: false, message: error });

    const image_url = req.file
      ? `/uploads/cars/${req.file.filename}`
      : (req.body.image_url && String(req.body.image_url).trim()) || existing.image_url;

    const updated = await Car.update(carId, { ...req.body, image_url });
    return res.json({
      success: true,
      message: 'Car details updated successfully.',
      car: updated
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Another car already uses this registration number.' });
    }
    next(err);
  }
});

// PATCH /api/admin/cars/:id/archive - Soft archive / restore
router.patch('/cars/:id/archive', async (req, res, next) => {
  try {
    const carId = Number(req.params.id);
    const existing = await Car.findById(carId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    const archived = req.body && typeof req.body.is_archived === 'boolean'
      ? req.body.is_archived
      : !existing.is_archived;

    const updated = await Car.setArchived(carId, archived);
    return res.json({
      success: true,
      message: archived ? 'Car archived and hidden from customer search.' : 'Car restored to active fleet.',
      car: updated
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/bookings
router.get('/bookings', async (req, res, next) => {
  try {
    const status = req.query.status ? String(req.query.status) : 'all';
    const search = req.query.search ? String(req.query.search) : '';
    const bookings = await Booking.findAll({ status, search });
    return res.json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/bookings/:id/status
router.patch('/bookings/:id/status', async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);
    const newStatus = String(req.body?.status || '').toLowerCase();
    const allowed = ['confirmed', 'ongoing', 'completed', 'cancelled'];

    if (!allowed.includes(newStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid booking status.' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    // Security rule: never allow confirming an unpaid booking manually without payment verification
    if (newStatus === 'confirmed' && booking.payment_status !== 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Cannot confirm a booking before payment is verified.'
      });
    }

    const updated = await Booking.updateStatus(bookingId, newStatus);
    return res.json({
      success: true,
      message: `Booking status updated to ${newStatus}.`,
      booking: updated
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/customers
router.get('/customers', async (req, res, next) => {
  try {
    const search = req.query.search ? String(req.query.search) : '';
    const customers = await User.listCustomers({ search });
    return res.json({ success: true, count: customers.length, customers });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/payments
router.get('/payments', async (req, res, next) => {
  try {
    const status = req.query.status ? String(req.query.status) : 'all';
    const search = req.query.search ? String(req.query.search) : '';
    const payments = await Payment.findAll({ status, search });
    return res.json({ success: true, count: payments.length, payments });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/reviews
router.get('/reviews', async (_req, res, next) => {
  try {
    const reviews = await Review.findAll();
    return res.json({ success: true, count: reviews.length, reviews });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/reviews/:id
router.delete('/reviews/:id', async (req, res, next) => {
  try {
    const removed = await Review.remove(Number(req.params.id));
    if (!removed) return res.status(404).json({ success: false, message: 'Review not found.' });
    return res.json({ success: true, message: 'Review deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
