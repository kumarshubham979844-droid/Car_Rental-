const express = require('express');
const { pool } = require('../config/database');
const Car = require('../models/Car');
const Booking = require('../models/Booking');
const { authenticate } = require('../middleware/authMiddleware');
const { validateBookingDates, calculateFare } = require('../utils/dateUtils');

const router = express.Router();

// POST /api/bookings - Create pending booking inside atomic MySQL transaction
// Prevents double-booking via row-level FOR UPDATE lock + date overlap check
router.post('/', authenticate, async (req, res, next) => {
  const {
    car_id,
    pickup_date,
    return_date,
    pickup_location = '',
    dropoff_location = '',
    notes = ''
  } = req.body || {};

  const carId = Number(car_id);
  if (!Number.isInteger(carId) || carId <= 0) {
    return res.status(400).json({ success: false, message: 'Please select a valid car.' });
  }

  const dateCheck = validateBookingDates(String(pickup_date || ''), String(return_date || ''));
  if (!dateCheck.valid) {
    return res.status(400).json({ success: false, message: dateCheck.error });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Release expired holds first so cars aren't stuck
    await Booking.expireStalePending(conn);

    // 1. Lock the car row to serialize concurrent booking requests for the same vehicle
    const car = await Car.findByIdForUpdate(conn, carId);
    if (!car || car.is_archived) {
      await conn.rollback();
      return res.status(404).json({
        success: false,
        message: 'This car is no longer available for booking.'
      });
    }

    // 2. Smart overlap check with FOR UPDATE lock
    const conflicts = await Booking.findConflicts(
      conn,
      carId,
      String(pickup_date),
      String(return_date),
      { forUpdate: true }
    );

    if (conflicts.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Sorry, ${car.name} is already reserved between ${conflicts[0].pickup_date} and ${conflicts[0].return_date}. Please choose different dates.`,
        conflicts: conflicts.map((c) => ({ pickup_date: c.pickup_date, return_date: c.return_date }))
      });
    }

    // 3. Authoritative server-side fare calculation (NEVER trust client price!)
    const fare = calculateFare(car.price_per_day, dateCheck.totalDays);
    const booking_code = await Booking.generateBookingCode(conn);
    const finalPickup = String(pickup_location).trim() || car.location;
    const finalDropoff = String(dropoff_location).trim() || finalPickup;

    const bookingId = await Booking.create(conn, {
      booking_code,
      user_id: req.user.id,
      car_id: carId,
      pickup_date: String(pickup_date),
      return_date: String(return_date),
      pickup_location: finalPickup,
      dropoff_location: finalDropoff,
      total_days: fare.total_days,
      price_per_day: fare.price_per_day,
      subtotal: fare.subtotal,
      tax_amount: fare.tax_amount,
      total_amount: fare.total_amount,
      notes: notes ? String(notes).trim().slice(0, 500) : null
    });

    await conn.commit();

    const booking = await Booking.findById(bookingId);
    return res.status(201).json({
      success: true,
      message: 'Booking hold created. Please complete payment to confirm your reservation.',
      booking
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// GET /api/bookings/my - Customer booking history
router.get('/my', authenticate, async (req, res, next) => {
  try {
    const status = req.query.status ? String(req.query.status) : 'all';
    const bookings = await Booking.findByUser(req.user.id, { status });
    return res.json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings/:id - Single booking receipt (owner or admin)
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    return res.json({ success: true, booking });
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings/:id/cancel - Customer cancels pending or upcoming confirmed booking
router.post('/:id/cancel', authenticate, async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Bookings with status "${booking.status}" cannot be cancelled.`
      });
    }

    const updated = await Booking.updateStatus(bookingId, 'cancelled');
    return res.json({
      success: true,
      message: 'Booking cancelled and vehicle dates released.',
      booking: updated
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
