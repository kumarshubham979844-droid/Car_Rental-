const { pool } = require('../config/database');

const Payment = {
  async create(conn, { booking_id, user_id, razorpay_order_id, amount, currency = 'INR', mode = 'razorpay' }) {
    const [result] = await conn.execute(
      `INSERT INTO payments (booking_id, user_id, razorpay_order_id, amount, currency, mode, status)
       VALUES (?, ?, ?, ?, ?, ?, 'created')`,
      [booking_id, user_id, razorpay_order_id, amount, currency, mode]
    );
    return result.insertId;
  },

  async findByOrderId(orderId, conn = pool, { forUpdate = false } = {}) {
    const lock = forUpdate ? 'FOR UPDATE' : '';
    const [rows] = await conn.execute(
      `SELECT * FROM payments WHERE razorpay_order_id = ? LIMIT 1 ${lock}`,
      [orderId]
    );
    return rows[0] || null;
  },

  async markPaid(conn, orderId, { payment_id, signature, payment_method = 'online' }) {
    await conn.execute(
      `UPDATE payments
       SET razorpay_payment_id = ?,
           razorpay_signature = ?,
           payment_method = ?,
           status = 'paid',
           failure_reason = NULL,
           paid_at = NOW()
       WHERE razorpay_order_id = ?`,
      [payment_id, signature, payment_method, orderId]
    );
  },

  async markFailed(conn, orderId, reason = 'Payment failed or cancelled by user') {
    await conn.execute(
      `UPDATE payments
       SET status = 'failed', failure_reason = ?
       WHERE razorpay_order_id = ? AND status = 'created'`,
      [String(reason).slice(0, 250), orderId]
    );
  },

  async findAll({ status = '', search = '' } = {}) {
    const params = [];
    const conditions = [];

    if (status && status !== 'all') {
      conditions.push('p.status = ?');
      params.push(status);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push('(p.razorpay_order_id LIKE ? OR p.razorpay_payment_id LIKE ? OR b.booking_code LIKE ? OR u.full_name LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.execute(
      `SELECT
         p.*,
         b.booking_code,
         b.status AS booking_status,
         c.name AS car_name,
         u.full_name AS customer_name,
         u.email AS customer_email
       FROM payments p
       INNER JOIN bookings b ON b.id = p.booking_id
       INNER JOIN cars c ON c.id = b.car_id
       INNER JOIN users u ON u.id = p.user_id
       ${whereClause}
       ORDER BY p.created_at DESC`,
      params
    );
    return rows;
  }
};

module.exports = Payment;
