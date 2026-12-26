const express = require('express');
const Review = require('../models/Review');
const Booking = require('../models/Booking');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

// GET /api/reviews/recent - Featured testimonials for customer home page
router.get('/recent', async (req, res, next) => {
  try {
    const limit = Math.min(12, Math.max(1, Number(req.query.limit || 6)));
    const reviews = await Review.findRecent(limit);
    return res.json({ success: true, reviews });
  } catch (err) {
    next(err);
  }
});

// GET /api/reviews/car/:carId
router.get('/car/:carId', async (req, res, next) => {
  try {
    const carId = Number(req.params.carId);
    const reviews = await Review.findByCar(carId);
    return res.json({ success: true, reviews });
  } catch (err) {
    next(err);
  }
});

// POST /api/reviews - Submit rating & feedback (authenticated)
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { car_id, booking_id = null, rating, comment } = req.body || {};
    const carId = Number(car_id);
    const numRating = Number(rating);

    if (!Number.isInteger(carId) || carId <= 0) {
      return res.status(400).json({ success: false, message: 'Valid car_id is required.' });
    }
    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5 stars.' });
    }
    if (!comment || String(comment).trim().length < 5) {
      return res.status(400).json({ success: false, message: 'Please write at least 5 characters for your review.' });
    }

    let finalBookingId = null;
    if (booking_id) {
      const booking = await Booking.findById(Number(booking_id));
      if (!booking || booking.user_id !== req.user.id || booking.car_id !== carId) {
        return res.status(403).json({ success: false, message: 'Invalid booking reference for this review.' });
      }
      if (!['confirmed', 'ongoing', 'completed'].includes(booking.status)) {
        return res.status(400).json({ success: false, message: 'You can only review confirmed or completed trips.' });
      }
      if (booking.review_id) {
        return res.status(409).json({ success: false, message: 'You have already reviewed this booking.' });
      }
      finalBookingId = booking.id;
    }

    const review = await Review.create({
      booking_id: finalBookingId,
      user_id: req.user.id,
      car_id: carId,
      rating: numRating,
      comment: String(comment).slice(0, 1000)
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you for your feedback!',
      review
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
