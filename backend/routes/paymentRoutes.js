const express = require('express');
const crypto = require('crypto');
const Razorpay = require('razorpay');
const { pool } = require('../config/database');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const Car = require('../models/Car');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

function isDemoMode() {
  const mode = (process.env.PAYMENT_MODE || 'demo').toLowerCase();
  if (mode === 'demo') return true;
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const secret = process.env.RAZORPAY_KEY_SECRET || '';
  return !keyId || !secret || keyId.includes('your_key_id');
}

function getSigningSecret(mode) {
  if (mode === 'demo') {
    const secret = process.env.DEMO_PAYMENT_SECRET;
    if (!secret) {
      throw new Error('DEMO_PAYMENT_SECRET is not configured.');
    }
    return secret;
  }
  if (!process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('RAZORPAY_KEY_SECRET is not configured.');
  }
  return process.env.RAZORPAY_KEY_SECRET;
}

function getRazorpayClient() {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
}

function computeSignature(orderId, paymentId, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

function verifySignatureConstantTime(expected, received) {
  if (typeof expected !== 'string' || typeof received !== 'string') return false;
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(received, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

// GET /api/payments/config - Public gateway mode info (NO secrets ever sent)
router.get('/config', (_req, res) => {
  const demo = isDemoMode();
  return res.json({
    success: true,
    mode: demo ? 'demo' : 'razorpay',
    key_id: demo ? 'rzp_demo_local_sandbox' : process.env.RAZORPAY_KEY_ID,
    currency: 'INR'
  });
});

// POST /api/payments/create-order - Create Razorpay (or signed Demo) order for a pending booking
router.post('/create-order', authenticate, async (req, res, next) => {
  const bookingId = Number(req.body && req.body.booking_id);
  if (!Number.isInteger(bookingId) || bookingId <= 0) {
    return res.status(400).json({ success: false, message: 'Valid booking_id is required.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await Booking.expireStalePending(conn);

    const booking = await Booking.findById(bookingId, conn);
    if (!booking) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    if (booking.user_id !== req.user.id) {
      await conn.rollback();
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (booking.payment_status === 'paid' || booking.status === 'confirmed') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'This booking is already paid and confirmed.' });
    }
    if (booking.status !== 'pending') {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot initiate payment for a "${booking.status}" booking. Please create a new booking.`
      });
    }

    // Amount in paise (integer) from authoritative DB booking record
    const amountPaise = Math.round(Number(booking.total_amount) * 100);
    const demo = isDemoMode();
    const mode = demo ? 'demo' : 'razorpay';

    let orderId;
    if (demo) {
      orderId = `order_demo_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    } else {
      const razorpay = getRazorpayClient();
      const order = await razorpay.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: booking.booking_code,
        notes: {
          booking_id: String(booking.id),
          booking_code: booking.booking_code,
          car_name: booking.car_name
        }
      });
      orderId = order.id;
    }

    // Store payment order record in DB
    await Payment.create(conn, {
      booking_id: booking.id,
      user_id: req.user.id,
      razorpay_order_id: orderId,
      amount: Number(booking.total_amount),
      currency: 'INR',
      mode
    });

    await conn.commit();

    return res.status(201).json({
      success: true,
      mode,
      key_id: demo ? 'rzp_demo_local_sandbox' : process.env.RAZORPAY_KEY_ID,
      order: {
        id: orderId,
        amount: amountPaise,
        currency: 'INR',
        receipt: booking.booking_code
      },
      booking: {
        id: booking.id,
        booking_code: booking.booking_code,
        car_name: booking.car_name,
        total_amount: Number(booking.total_amount),
        customer_name: booking.customer_name,
        customer_email: booking.customer_email,
        customer_phone: booking.customer_phone
      }
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// POST /api/payments/demo-authorize - ONLY available in PAYMENT_MODE=demo
// Simulates the Razorpay gateway checkout signing a completed payment with the backend secret.
// The client still MUST pass the returned payload to POST /api/payments/verify to confirm the booking.
router.post('/demo-authorize', authenticate, async (req, res, next) => {
  try {
    if (!isDemoMode()) {
      return res.status(403).json({
        success: false,
        message: 'Demo authorization is disabled in live Razorpay mode.'
      });
    }

    const { razorpay_order_id, payment_method = 'UPI' } = req.body || {};
    if (!razorpay_order_id) {
      return res.status(400).json({ success: false, message: 'razorpay_order_id is required.' });
    }

    const payment = await Payment.findByOrderId(String(razorpay_order_id));
    if (!payment || payment.mode !== 'demo') {
      return res.status(404).json({ success: false, message: 'Demo payment order not found.' });
    }
    if (payment.user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (payment.status !== 'created') {
      return res.status(400).json({ success: false, message: 'Order is no longer open for payment.' });
    }

    const paymentId = `pay_demo_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const signature = computeSignature(payment.razorpay_order_id, paymentId, getSigningSecret('demo'));

    return res.json({
      success: true,
      razorpay_order_id: payment.razorpay_order_id,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
      payment_method: String(payment_method).slice(0, 40)
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/payments/verify - Cryptographic HMAC-SHA256 verification before confirming booking
router.post('/verify', authenticate, async (req, res, next) => {
  const {
    booking_id,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    payment_method = 'online'
  } = req.body || {};

  if (!booking_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({
      success: false,
      message: 'Missing payment verification fields.'
    });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const payment = await Payment.findByOrderId(String(razorpay_order_id), conn, { forUpdate: true });
    if (!payment) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Payment order not found.' });
    }

    if (payment.user_id !== req.user.id || payment.booking_id !== Number(booking_id)) {
      await conn.rollback();
      return res.status(403).json({ success: false, message: 'Payment order does not match this booking.' });
    }

    if (payment.status === 'paid') {
      await conn.commit();
      const booking = await Booking.findById(payment.booking_id);
      return res.json({
        success: true,
        already_verified: true,
        message: 'Payment already verified and booking confirmed.',
        booking
      });
    }

    // Recompute HMAC-SHA256 using server-only secret
    const expectedSignature = computeSignature(
      payment.razorpay_order_id,
      String(razorpay_payment_id),
      getSigningSecret(payment.mode)
    );

    if (!verifySignatureConstantTime(expectedSignature, String(razorpay_signature))) {
      await Payment.markFailed(conn, payment.razorpay_order_id, 'Invalid HMAC-SHA256 signature');
      await conn.commit();
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed! Invalid signature. Booking was NOT confirmed.'
      });
    }

    // Lock the car row and double-check there is no conflicting booking
    const [bookingRows] = await conn.execute(
      `SELECT * FROM bookings WHERE id = ? LIMIT 1 FOR UPDATE`,
      [payment.booking_id]
    );
    const bookingRow = bookingRows[0];
    if (!bookingRow) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    await Car.findByIdForUpdate(conn, bookingRow.car_id);
    const conflicts = await Booking.findConflicts(
      conn,
      bookingRow.car_id,
      bookingRow.pickup_date,
      bookingRow.return_date,
      { excludeBookingId: bookingRow.id, forUpdate: true }
    );

    if (conflicts.length > 0) {
      await Payment.markPaid(conn, payment.razorpay_order_id, {
        payment_id: String(razorpay_payment_id),
        signature: String(razorpay_signature),
        payment_method: String(payment_method).slice(0, 40)
      });
      await conn.execute(
        `UPDATE bookings SET status = 'cancelled', payment_status = 'refunded', pending_expires_at = NULL WHERE id = ?`,
        [bookingRow.id]
      );
      await conn.commit();
      return res.status(409).json({
        success: false,
        message: 'Your hold expired and the car was just booked by another customer. A refund has been initiated.'
      });
    }

    // All checks passed! Confirm payment and booking atomically
    await Payment.markPaid(conn, payment.razorpay_order_id, {
      payment_id: String(razorpay_payment_id),
      signature: String(razorpay_signature),
      payment_method: String(payment_method).slice(0, 40)
    });

    await conn.execute(
      `UPDATE bookings
       SET status = 'confirmed',
           payment_status = 'paid',
           pending_expires_at = NULL
       WHERE id = ?`,
      [bookingRow.id]
    );

    await conn.commit();

    const confirmedBooking = await Booking.findById(bookingRow.id);
    return res.json({
      success: true,
      message: 'Payment verified successfully! Your booking is now confirmed.',
      booking: confirmedBooking
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// POST /api/payments/fail - Mark failed/cancelled checkout attempt cleanly
router.post('/fail', authenticate, async (req, res, next) => {
  const { razorpay_order_id, reason = 'Checkout dismissed by user' } = req.body || {};
  if (!razorpay_order_id) {
    return res.status(400).json({ success: false, message: 'razorpay_order_id is required.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const payment = await Payment.findByOrderId(String(razorpay_order_id), conn, { forUpdate: true });
    if (!payment || payment.user_id !== req.user.id) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Payment order not found.' });
    }
    if (payment.status === 'created') {
      await Payment.markFailed(conn, payment.razorpay_order_id, reason);
    }
    await conn.commit();
    return res.json({ success: true, message: 'Payment attempt marked as failed.' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// POST /api/payments/webhook - Production Razorpay Webhook handler (raw body verified)
async function webhookHandler(req, res) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers['x-razorpay-signature'];

    if (!webhookSecret || webhookSecret.includes('your_razorpay_webhook_secret') || !signature) {
      return res.status(400).json({ success: false, message: 'Webhook not configured.' });
    }

    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(req.body)
      .digest('hex');

    if (!verifySignatureConstantTime(expected, String(signature))) {
      return res.status(400).json({ success: false, message: 'Invalid webhook signature.' });
    }

    const payload = JSON.parse(req.body.toString('utf8'));
    const event = payload.event;
    const paymentEntity = payload?.payload?.payment?.entity;

    if (event === 'payment.captured' && paymentEntity?.order_id) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const payment = await Payment.findByOrderId(paymentEntity.order_id, conn, { forUpdate: true });
        if (payment && payment.status !== 'paid') {
          await Payment.markPaid(conn, paymentEntity.order_id, {
            payment_id: paymentEntity.id,
            signature: String(signature),
            payment_method: paymentEntity.method || 'online'
          });
          await conn.execute(
            `UPDATE bookings SET status = 'confirmed', payment_status = 'paid', pending_expires_at = NULL
             WHERE id = ? AND status = 'pending'`,
            [payment.booking_id]
          );
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    return res.json({ status: 'ok' });
  } catch (err) {
    console.error('[Webhook Error]', err.message);
    return res.status(500).json({ success: false });
  }
}

router.webhookHandler = webhookHandler;
module.exports = router;
