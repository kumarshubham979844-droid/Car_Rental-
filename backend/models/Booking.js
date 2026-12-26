const { pool } = require('../config/database');

const Booking = {
  async expireStalePending(conn = pool) {
    await conn.execute(
      `UPDATE bookings
       SET status = 'expired', payment_status = CASE WHEN payment_status = 'unpaid' THEN 'failed' ELSE payment_status END
       WHERE status = 'pending' AND pending_expires_at IS NOT NULL AND pending_expires_at <= NOW()`
    );
  },

  /**
   * Smart Availability Check:
   * Returns conflicting bookings overlapping [pickupDate, returnDate).
   * Allows turnaround on the same day (existing return_date == new pickup_date).
   */
  async findConflicts(conn, carId, pickupDate, returnDate, { excludeBookingId = null, forUpdate = false } = {}) {
    const params = [carId, returnDate, pickupDate];
    let excludeClause = '';
    if (excludeBookingId) {
      excludeClause = 'AND id != ?';
      params.push(excludeBookingId);
    }
    const lockClause = forUpdate ? 'FOR UPDATE' : '';

    const [rows] = await conn.execute(
      `SELECT id, booking_code, pickup_date, return_date, status, pending_expires_at
       FROM bookings
       WHERE car_id = ?
         AND (
           status IN ('confirmed', 'ongoing')
           OR (status = 'pending' AND pending_expires_at > NOW())
         )
         AND pickup_date < ?
         AND return_date > ?
         ${excludeClause}
       ${lockClause}`,
      params
    );
    return rows;
  },

  async getUpcomingReservedRanges(carId) {
    await this.expireStalePending();
    const [rows] = await pool.execute(
      `SELECT pickup_date, return_date, status
       FROM bookings
       WHERE car_id = ?
         AND (
           status IN ('confirmed', 'ongoing')
           OR (status = 'pending' AND pending_expires_at > NOW())
         )
         AND return_date >= CURDATE()
       ORDER BY pickup_date ASC`,
      [carId]
    );
    return rows;
  },

  async generateBookingCode(conn) {
    const year = new Date().getFullYear();
    const [rows] = await conn.execute(
      `SELECT COALESCE(MAX(id), 0) + 1 AS next_num FROM bookings`
    );
    const num = String(rows[0].next_num).padStart(4, '0');
    const rand = Math.floor(10 + Math.random() * 90);
    return `SCR-${year}-${num}${rand}`;
  },

  async create(conn, data) {
    const holdMinutes = Math.max(5, Number(process.env.PENDING_HOLD_MINUTES || 15));
    const [result] = await conn.execute(
      `INSERT INTO bookings
       (booking_code, user_id, car_id, pickup_date, return_date, pickup_location, dropoff_location,
        total_days, price_per_day, subtotal, tax_amount, total_amount, status, payment_status, notes, pending_expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'unpaid', ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
      [
        data.booking_code,
        data.user_id,
        data.car_id,
        data.pickup_date,
        data.return_date,
        data.pickup_location,
        data.dropoff_location,
        data.total_days,
        data.price_per_day,
        data.subtotal,
        data.tax_amount,
        data.total_amount,
        data.notes || null,
        holdMinutes
      ]
    );
    return result.insertId;
  },

  async findById(id, conn = pool) {
    const [rows] = await conn.execute(
      `SELECT
         b.*,
         c.name AS car_name,
         c.brand AS car_brand,
         c.category AS car_category,
         c.fuel_type AS car_fuel_type,
         c.transmission AS car_transmission,
         c.seating_capacity AS car_seating_capacity,
         c.registration_number AS car_registration_number,
         c.image_url AS car_image_url,
         u.full_name AS customer_name,
         u.email AS customer_email,
         u.phone AS customer_phone,
         p.razorpay_order_id,
         p.razorpay_payment_id,
         p.payment_method,
         p.mode AS payment_mode,
         p.paid_at,
         r.id AS review_id,
         r.rating AS review_rating
       FROM bookings b
       INNER JOIN cars c ON c.id = b.car_id
       INNER JOIN users u ON u.id = b.user_id
       LEFT JOIN payments p ON p.id = (
         SELECT p2.id FROM payments p2
         WHERE p2.booking_id = b.id
         ORDER BY FIELD(p2.status, 'paid', 'created', 'failed', 'refunded'), p2.id DESC
         LIMIT 1
       )
       LEFT JOIN reviews r ON r.booking_id = b.id
       WHERE b.id = ?
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },

  async findByUser(userId, { status = '' } = {}) {
    await this.expireStalePending();
    const params = [userId];
    let where = 'WHERE b.user_id = ?';
    if (status && status !== 'all') {
      where += ' AND b.status = ?';
      params.push(status);
    }

    const [rows] = await pool.execute(
      `SELECT
         b.*,
         c.name AS car_name,
         c.brand AS car_brand,
         c.category AS car_category,
         c.fuel_type AS car_fuel_type,
         c.seating_capacity AS car_seating_capacity,
         c.image_url AS car_image_url,
         p.razorpay_order_id,
         p.razorpay_payment_id,
         p.payment_method,
         p.mode AS payment_mode,
         p.paid_at,
         r.id AS review_id,
         r.rating AS review_rating
       FROM bookings b
       INNER JOIN cars c ON c.id = b.car_id
       LEFT JOIN payments p ON p.id = (
         SELECT p2.id FROM payments p2
         WHERE p2.booking_id = b.id
         ORDER BY FIELD(p2.status, 'paid', 'created', 'failed', 'refunded'), p2.id DESC
         LIMIT 1
       )
       LEFT JOIN reviews r ON r.booking_id = b.id
       ${where}
       ORDER BY b.created_at DESC`,
      params
    );
    return rows;
  },

  async findAll({ status = '', search = '' } = {}) {
    await this.expireStalePending();
    const params = [];
    const conditions = [];

    if (status && status !== 'all') {
      conditions.push('b.status = ?');
      params.push(status);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push('(b.booking_code LIKE ? OR u.full_name LIKE ? OR u.email LIKE ? OR c.name LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.execute(
      `SELECT
         b.*,
         c.name AS car_name,
         c.brand AS car_brand,
         c.registration_number AS car_registration_number,
         c.image_url AS car_image_url,
         u.full_name AS customer_name,
         u.email AS customer_email,
         u.phone AS customer_phone,
         p.razorpay_order_id,
         p.razorpay_payment_id,
         p.payment_method,
         p.mode AS payment_mode,
         p.paid_at
       FROM bookings b
       INNER JOIN cars c ON c.id = b.car_id
       INNER JOIN users u ON u.id = b.user_id
       LEFT JOIN payments p ON p.id = (
         SELECT p2.id FROM payments p2
         WHERE p2.booking_id = b.id
         ORDER BY FIELD(p2.status, 'paid', 'created', 'failed', 'refunded'), p2.id DESC
         LIMIT 1
       )
       ${whereClause}
       ORDER BY b.created_at DESC`,
      params
    );
    return rows;
  },

  async updateStatus(id, status) {
    await pool.execute(
      `UPDATE bookings
       SET status = ?,
           pending_expires_at = CASE WHEN ? IN ('confirmed', 'ongoing', 'completed', 'cancelled', 'expired') THEN NULL ELSE pending_expires_at END
       WHERE id = ?`,
      [status, status, id]
    );
    return this.findById(id);
  }
};

module.exports = Booking;
