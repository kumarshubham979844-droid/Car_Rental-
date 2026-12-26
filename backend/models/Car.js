const { pool } = require('../config/database');

function parseFeatures(row) {
  if (!row) return null;
  let features = [];
  if (Array.isArray(row.features)) {
    features = row.features;
  } else if (typeof row.features === 'string' && row.features.trim()) {
    try {
      const parsed = JSON.parse(row.features);
      if (Array.isArray(parsed)) features = parsed;
    } catch {
      features = row.features.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return {
    ...row,
    price_per_day: Number(row.price_per_day),
    seating_capacity: Number(row.seating_capacity),
    is_archived: Boolean(row.is_archived),
    avg_rating: row.avg_rating !== undefined && row.avg_rating !== null ? Number(Number(row.avg_rating).toFixed(1)) : 0,
    review_count: row.review_count !== undefined ? Number(row.review_count) : 0,
    features
  };
}

const Car = {
  async findAll({
    search = '',
    fuel_type = '',
    category = '',
    transmission = '',
    min_seats = null,
    max_price = null,
    location = '',
    pickup_date = '',
    return_date = '',
    sort = 'featured',
    includeArchived = false
  } = {}) {
    const params = [];
    const conditions = [];

    if (!includeArchived) {
      conditions.push('c.is_archived = 0');
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push('(c.name LIKE ? OR c.brand LIKE ? OR c.category LIKE ? OR c.location LIKE ?)');
      params.push(term, term, term, term);
    }

    if (fuel_type && fuel_type !== 'all') {
      conditions.push('c.fuel_type = ?');
      params.push(fuel_type);
    }

    if (category && category !== 'all') {
      conditions.push('c.category = ?');
      params.push(category);
    }

    if (transmission && transmission !== 'all') {
      conditions.push('c.transmission = ?');
      params.push(transmission);
    }

    if (min_seats !== null && min_seats !== '' && Number(min_seats) > 0) {
      conditions.push('c.seating_capacity >= ?');
      params.push(Number(min_seats));
    }

    if (max_price !== null && max_price !== '' && Number(max_price) > 0) {
      conditions.push('c.price_per_day <= ?');
      params.push(Number(max_price));
    }

    if (location && location.trim()) {
      conditions.push('c.location LIKE ?');
      params.push(`%${location.trim()}%`);
    }

    // Smart Date-Wise Availability Filter: exclude cars with overlapping active/valid-pending bookings
    if (pickup_date && return_date) {
      conditions.push(`
        NOT EXISTS (
          SELECT 1 FROM bookings b
          WHERE b.car_id = c.id
            AND (
              b.status IN ('confirmed', 'ongoing')
              OR (b.status = 'pending' AND b.pending_expires_at > NOW())
            )
            AND b.pickup_date < ?
            AND b.return_date > ?
        )
      `);
      params.push(return_date, pickup_date);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'ORDER BY c.is_archived ASC, c.created_at DESC';
    switch (sort) {
      case 'price_asc':
        orderBy = 'ORDER BY c.price_per_day ASC';
        break;
      case 'price_desc':
        orderBy = 'ORDER BY c.price_per_day DESC';
        break;
      case 'rating':
        orderBy = 'ORDER BY avg_rating DESC, review_count DESC';
        break;
      case 'seats_desc':
        orderBy = 'ORDER BY c.seating_capacity DESC, c.price_per_day ASC';
        break;
      default:
        orderBy = 'ORDER BY c.is_archived ASC, avg_rating DESC, c.id ASC';
    }

    const [rows] = await pool.execute(
      `SELECT
         c.*,
         COALESCE(AVG(r.rating), 0) AS avg_rating,
         COUNT(DISTINCT r.id) AS review_count,
         (
           SELECT COUNT(*) FROM bookings b2
           WHERE b2.car_id = c.id
             AND b2.status IN ('confirmed', 'ongoing', 'completed')
         ) AS booking_count
       FROM cars c
       LEFT JOIN reviews r ON r.car_id = c.id
       ${whereClause}
       GROUP BY c.id
       ${orderBy}`,
      params
    );

    return rows.map(parseFeatures);
  },

  async findById(id) {
    const [rows] = await pool.execute(
      `SELECT
         c.*,
         COALESCE(AVG(r.rating), 0) AS avg_rating,
         COUNT(DISTINCT r.id) AS review_count
       FROM cars c
       LEFT JOIN reviews r ON r.car_id = c.id
       WHERE c.id = ?
       GROUP BY c.id
       LIMIT 1`,
      [id]
    );
    return parseFeatures(rows[0] || null);
  },

  async findByIdForUpdate(conn, id) {
    const [rows] = await conn.execute(
      `SELECT * FROM cars WHERE id = ? LIMIT 1 FOR UPDATE`,
      [id]
    );
    return parseFeatures(rows[0] || null);
  },

  async create(data) {
    const featuresJson = Array.isArray(data.features)
      ? JSON.stringify(data.features)
      : JSON.stringify(
          typeof data.features === 'string' && data.features.trim()
            ? data.features.split(',').map((s) => s.trim()).filter(Boolean)
            : []
        );

    const [result] = await pool.execute(
      `INSERT INTO cars
       (name, brand, model_year, registration_number, category, fuel_type, transmission,
        seating_capacity, price_per_day, mileage, color, location, image_url, description, features)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.name.trim(),
        data.brand.trim(),
        Number(data.model_year),
        data.registration_number.trim().toUpperCase(),
        data.category,
        data.fuel_type,
        data.transmission,
        Number(data.seating_capacity),
        Number(data.price_per_day),
        data.mileage ? data.mileage.trim() : null,
        data.color ? data.color.trim() : null,
        data.location ? data.location.trim() : 'New Delhi',
        data.image_url || '/images/car-creta.png',
        data.description ? data.description.trim() : null,
        featuresJson
      ]
    );
    return this.findById(result.insertId);
  },

  async update(id, data) {
    const featuresJson = Array.isArray(data.features)
      ? JSON.stringify(data.features)
      : JSON.stringify(
          typeof data.features === 'string' && data.features.trim()
            ? data.features.split(',').map((s) => s.trim()).filter(Boolean)
            : []
        );

    await pool.execute(
      `UPDATE cars SET
         name = ?,
         brand = ?,
         model_year = ?,
         registration_number = ?,
         category = ?,
         fuel_type = ?,
         transmission = ?,
         seating_capacity = ?,
         price_per_day = ?,
         mileage = ?,
         color = ?,
         location = ?,
         image_url = ?,
         description = ?,
         features = ?
       WHERE id = ?`,
      [
        data.name.trim(),
        data.brand.trim(),
        Number(data.model_year),
        data.registration_number.trim().toUpperCase(),
        data.category,
        data.fuel_type,
        data.transmission,
        Number(data.seating_capacity),
        Number(data.price_per_day),
        data.mileage ? data.mileage.trim() : null,
        data.color ? data.color.trim() : null,
        data.location ? data.location.trim() : 'New Delhi',
        data.image_url || '/images/car-creta.png',
        data.description ? data.description.trim() : null,
        featuresJson,
        id
      ]
    );
    return this.findById(id);
  },

  async setArchived(id, archived) {
    await pool.execute(
      `UPDATE cars SET is_archived = ? WHERE id = ?`,
      [archived ? 1 : 0, id]
    );
    return this.findById(id);
  }
};

module.exports = Car;
