const { pool } = require('../config/database');

const Review = {
  async findByCar(carId) {
    const [rows] = await pool.execute(
      `SELECT
         r.id, r.booking_id, r.car_id, r.rating, r.comment, r.created_at,
         u.full_name AS customer_name
       FROM reviews r
       INNER JOIN users u ON u.id = r.user_id
       WHERE r.car_id = ?
       ORDER BY r.created_at DESC`,
      [carId]
    );
    return rows;
  },

  async findAll() {
    const [rows] = await pool.execute(
      `SELECT
         r.id, r.booking_id, r.car_id, r.rating, r.comment, r.created_at,
         u.full_name AS customer_name,
         u.email AS customer_email,
         c.name AS car_name,
         c.brand AS car_brand,
         b.booking_code
       FROM reviews r
       INNER JOIN users u ON u.id = r.user_id
       INNER JOIN cars c ON c.id = r.car_id
       LEFT JOIN bookings b ON b.id = r.booking_id
       ORDER BY r.created_at DESC`
    );
    return rows;
  },

  async findRecent(limit = 6) {
    const [rows] = await pool.execute(
      `SELECT
         r.id, r.rating, r.comment, r.created_at,
         u.full_name AS customer_name,
         c.name AS car_name,
         c.image_url AS car_image_url
       FROM reviews r
       INNER JOIN users u ON u.id = r.user_id
       INNER JOIN cars c ON c.id = r.car_id
       WHERE r.rating >= 4
       ORDER BY r.created_at DESC
       LIMIT ?`,
      [Number(limit)]
    );
    return rows;
  },

  async create({ booking_id = null, user_id, car_id, rating, comment }) {
    const [result] = await pool.execute(
      `INSERT INTO reviews (booking_id, user_id, car_id, rating, comment)
       VALUES (?, ?, ?, ?, ?)`,
      [booking_id, user_id, car_id, Number(rating), comment.trim()]
    );
    const [rows] = await pool.execute(
      `SELECT r.*, u.full_name AS customer_name
       FROM reviews r
       INNER JOIN users u ON u.id = r.user_id
       WHERE r.id = ? LIMIT 1`,
      [result.insertId]
    );
    return rows[0];
  },

  async remove(id) {
    const [result] = await pool.execute(`DELETE FROM reviews WHERE id = ?`, [id]);
    return result.affectedRows > 0;
  }
};

module.exports = Review;
