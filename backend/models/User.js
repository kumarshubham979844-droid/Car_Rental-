const { pool } = require('../config/database');

const PUBLIC_FIELDS = `
  id, full_name, email, phone, role, preferred_lang, license_number, is_active, created_at, updated_at
`;

const User = {
  async findByEmail(email) {
    const [rows] = await pool.execute(
      `SELECT id, full_name, email, password_hash, phone, role, preferred_lang, license_number, is_active, created_at
       FROM users WHERE email = ? LIMIT 1`,
      [email.toLowerCase().trim()]
    );
    return rows[0] || null;
  },

  async findById(id) {
    const [rows] = await pool.execute(
      `SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ? LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },

  async create({ full_name, email, password_hash, phone, role = 'customer', preferred_lang = 'en', license_number = null }) {
    const [result] = await pool.execute(
      `INSERT INTO users (full_name, email, password_hash, phone, role, preferred_lang, license_number)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        full_name.trim(),
        email.toLowerCase().trim(),
        password_hash,
        phone.trim(),
        role,
        preferred_lang === 'hi' ? 'hi' : 'en',
        license_number ? license_number.trim() : null
      ]
    );
    return this.findById(result.insertId);
  },

  async updateLanguage(id, lang) {
    const normalized = lang === 'hi' ? 'hi' : 'en';
    await pool.execute(
      `UPDATE users SET preferred_lang = ? WHERE id = ?`,
      [normalized, id]
    );
    return normalized;
  },

  async updateProfile(id, { full_name, phone, license_number }) {
    await pool.execute(
      `UPDATE users SET full_name = ?, phone = ?, license_number = ? WHERE id = ?`,
      [full_name.trim(), phone.trim(), license_number ? license_number.trim() : null, id]
    );
    return this.findById(id);
  },

  async listCustomers({ search = '' } = {}) {
    const params = [];
    let where = `WHERE u.role = 'customer'`;
    if (search.trim()) {
      where += ` AND (u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)`;
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    const [rows] = await pool.execute(
      `SELECT
         u.id,
         u.full_name,
         u.email,
         u.phone,
         u.license_number,
         u.preferred_lang,
         u.is_active,
         u.created_at,
         COUNT(b.id) AS total_bookings,
         SUM(CASE WHEN b.status IN ('confirmed', 'ongoing', 'completed') THEN 1 ELSE 0 END) AS completed_or_active_bookings,
         COALESCE(SUM(CASE WHEN b.payment_status = 'paid' THEN b.total_amount ELSE 0 END), 0) AS total_spent
       FROM users u
       LEFT JOIN bookings b ON b.user_id = u.id
       ${where}
       GROUP BY u.id
       ORDER BY u.created_at DESC`,
      params
    );
    return rows;
  }
};

module.exports = User;
