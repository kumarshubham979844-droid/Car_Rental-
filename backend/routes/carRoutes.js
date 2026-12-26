const express = require('express');
const Car = require('../models/Car');
const Booking = require('../models/Booking');
const Review = require('../models/Review');
const { pool } = require('../config/database');
const { validateBookingDates, calculateFare } = require('../utils/dateUtils');

const router = express.Router();

// GET /api/cars/meta - Filter options derived from live inventory
router.get('/meta', async (_req, res, next) => {
  try {
    const [locations] = await pool.execute(
      `SELECT DISTINCT location FROM cars WHERE is_archived = 0 ORDER BY location ASC`
    );
    const [priceRange] = await pool.execute(
      `SELECT MIN(price_per_day) AS min_price, MAX(price_per_day) AS max_price, COUNT(*) AS total_cars
       FROM cars WHERE is_archived = 0`
    );
    const [brands] = await pool.execute(
      `SELECT DISTINCT brand FROM cars WHERE is_archived = 0 ORDER BY brand ASC`
    );

    return res.json({
      success: true,
      meta: {
        locations: locations.map((r) => r.location),
        brands: brands.map((r) => r.brand),
        fuel_types: ['Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG'],
        categories: ['Hatchback', 'Sedan', 'SUV', 'MUV', 'Luxury', 'EV'],
        min_price: Number(priceRange[0]?.min_price || 0),
        max_price: Number(priceRange[0]?.max_price || 15000),
        total_cars: Number(priceRange[0]?.total_cars || 0),
        gst_rate: Number(process.env.GST_RATE || 18)
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/cars - Search, filter & date-wise availability check
router.get('/', async (req, res, next) => {
  try {
    await Booking.expireStalePending();

    const {
      search = '',
      fuel_type = '',
      category = '',
      transmission = '',
      min_seats = '',
      max_price = '',
      location = '',
      pickup_date = '',
      return_date = '',
      sort = 'featured'
    } = req.query;

    let validatedDates = null;
    if (pickup_date || return_date) {
      const check = validateBookingDates(String(pickup_date), String(return_date));
      if (!check.valid) {
        return res.status(400).json({ success: false, message: check.error });
      }
      validatedDates = { pickup_date: String(pickup_date), return_date: String(return_date), total_days: check.totalDays };
    }

    const cars = await Car.findAll({
      search: String(search),
      fuel_type: String(fuel_type),
      category: String(category),
      transmission: String(transmission),
      min_seats: min_seats ? Number(min_seats) : null,
      max_price: max_price ? Number(max_price) : null,
      location: String(location),
      pickup_date: validatedDates ? validatedDates.pickup_date : '',
      return_date: validatedDates ? validatedDates.return_date : '',
      sort: String(sort),
      includeArchived: false
    });

    return res.json({
      success: true,
      count: cars.length,
      dates: validatedDates,
      cars
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/cars/:id/availability?pickup_date=YYYY-MM-DD&return_date=YYYY-MM-DD
router.get('/:id/availability', async (req, res, next) => {
  try {
    const carId = Number(req.params.id);
    if (!Number.isInteger(carId) || carId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid car ID.' });
    }

    const { pickup_date, return_date } = req.query;
    const dateCheck = validateBookingDates(String(pickup_date || ''), String(return_date || ''));
    if (!dateCheck.valid) {
      return res.status(400).json({ success: false, message: dateCheck.error });
    }

    const car = await Car.findById(carId);
    if (!car || car.is_archived) {
      return res.status(404).json({ success: false, message: 'Car not found or currently unavailable.' });
    }

    await Booking.expireStalePending();
    const conflicts = await Booking.findConflicts(pool, carId, String(pickup_date), String(return_date));
    const fare = calculateFare(car.price_per_day, dateCheck.totalDays);

    return res.json({
      success: true,
      available: conflicts.length === 0,
      conflicts: conflicts.map((c) => ({
        pickup_date: c.pickup_date,
        return_date: c.return_date,
        status: c.status
      })),
      fare
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/cars/:id - Full details, reserved dates, and customer reviews
router.get('/:id', async (req, res, next) => {
  try {
    const carId = Number(req.params.id);
    if (!Number.isInteger(carId) || carId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid car ID.' });
    }

    const car = await Car.findById(carId);
    if (!car || car.is_archived) {
      return res.status(404).json({ success: false, message: 'Car not found.' });
    }

    const [reserved_ranges, reviews] = await Promise.all([
      Booking.getUpcomingReservedRanges(carId),
      Review.findByCar(carId)
    ]);

    return res.json({
      success: true,
      car,
      reserved_ranges,
      reviews,
      gst_rate: Number(process.env.GST_RATE || 18)
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
