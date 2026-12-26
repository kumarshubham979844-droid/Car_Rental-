/**
 * Smart Car Rental Booking System - Database Seed Script
 * Run with: cd backend && npm run seed
 * Safe to re-run (uses idempotent checks).
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');

function dateOffset(daysFromToday) {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysFromToday);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function seed() {
  const conn = await pool.getConnection();
  try {
    console.log('[Seed] Starting database seed...');

    // 1. Seed Users (Admin + Demo Customers)
    const adminHash = await bcrypt.hash('Admin@123', 12);
    const customerHash = await bcrypt.hash('Customer@123', 12);

    const users = [
      ['Admin Manager', 'admin@smartcar.in', adminHash, '+91 98100 00001', 'admin', 'en', 'DL-ADM-0001'],
      ['Aarav Sharma', 'aarav@example.com', customerHash, '+91 98765 43210', 'customer', 'en', 'DL-04-2021-88412'],
      ['Priya Verma', 'priya@example.com', customerHash, '+91 98234 56789', 'customer', 'hi', 'MH-12-2020-33219'],
      ['Rohan Mehta', 'rohan@example.com', customerHash, '+91 99112 23344', 'customer', 'en', 'KA-01-2022-77451']
    ];

    for (const u of users) {
      await conn.execute(
        `INSERT IGNORE INTO users (full_name, email, password_hash, phone, role, preferred_lang, license_number)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        u
      );
    }

    const [[admin]] = await conn.execute(`SELECT id FROM users WHERE email = 'admin@smartcar.in'`);
    const [[aarav]] = await conn.execute(`SELECT id FROM users WHERE email = 'aarav@example.com'`);
    const [[priya]] = await conn.execute(`SELECT id FROM users WHERE email = 'priya@example.com'`);
    const [[rohan]] = await conn.execute(`SELECT id FROM users WHERE email = 'rohan@example.com'`);
    console.log(`[Seed] Users ready (Admin ID: ${admin.id})`);

    // 2. Seed Cars (Fleet using bundled offline photorealistic studio images)
    const cars = [
      {
        name: 'Hyundai Creta SX',
        brand: 'Hyundai',
        model_year: 2025,
        registration_number: 'DL-01-CA-4821',
        category: 'SUV',
        fuel_type: 'Petrol',
        transmission: 'Automatic',
        seating_capacity: 5,
        price_per_day: 2800,
        mileage: '17.4 km/l',
        color: 'Atlas White',
        location: 'New Delhi',
        image_url: '/images/car-creta.jpg',
        description: 'Spacious panoramic-sunroof SUV engineered for highway comfort and effortless city driving.',
        features: ['Panoramic Sunroof', 'Apple CarPlay', 'Ventilated Seats', 'Rear Camera', 'Cruise Control', '6 Airbags']
      },
      {
        name: 'Honda City ZX',
        brand: 'Honda',
        model_year: 2025,
        registration_number: 'MH-02-CB-7319',
        category: 'Sedan',
        fuel_type: 'Hybrid',
        transmission: 'Automatic',
        seating_capacity: 5,
        price_per_day: 2400,
        mileage: '26.5 km/l',
        color: 'Pearl Silver',
        location: 'Mumbai',
        image_url: '/images/car-city.jpg',
        description: 'Refined executive hybrid sedan delivering ultra-smooth rides and remarkable fuel economy.',
        features: ['LaneWatch Camera', 'Hybrid Efficiency', 'Leatherette Seats', 'Keyless Entry', 'ADAS Suite']
      },
      {
        name: 'Maruti Swift ZXi+',
        brand: 'Maruti Suzuki',
        model_year: 2024,
        registration_number: 'DL-04-CD-2190',
        category: 'Hatchback',
        fuel_type: 'CNG',
        transmission: 'Manual',
        seating_capacity: 5,
        price_per_day: 1350,
        mileage: '30.9 km/kg',
        color: 'Nexa Royal Blue',
        location: 'New Delhi',
        image_url: '/images/car-swift.jpg',
        description: 'Zippy, economical hatchback ideal for daily commutes, student trips, and nimble city parking.',
        features: ['Touchscreen Audio', 'Dual Airbags', 'Auto Climate AC', 'CNG Dual Fuel', 'Bluetooth']
      },
      {
        name: 'Toyota Innova Crysta',
        brand: 'Toyota',
        model_year: 2024,
        registration_number: 'KA-03-CE-9045',
        category: 'MUV',
        fuel_type: 'Diesel',
        transmission: 'Automatic',
        seating_capacity: 7,
        price_per_day: 3600,
        mileage: '15.1 km/l',
        color: 'Bronze Mica',
        location: 'Bengaluru',
        image_url: '/images/car-innova.jpg',
        description: 'Gold-standard 7-seater family cruiser with captain seats and unbeatable long-distance comfort.',
        features: ['Captain Seats', 'Rear AC Vents', '7 Airbags', 'Large Boot', 'Eco & Power Modes']
      },
      {
        name: 'Toyota Fortuner Legender',
        brand: 'Toyota',
        model_year: 2025,
        registration_number: 'DL-08-CF-5501',
        category: 'Luxury',
        fuel_type: 'Diesel',
        transmission: 'Automatic',
        seating_capacity: 7,
        price_per_day: 5800,
        mileage: '14.2 km/l',
        color: 'Graphite Gray',
        location: 'Jaipur',
        image_url: '/images/car-fortuner.jpg',
        description: 'Commanding full-size 7-seater luxury SUV with 4x4 capability for VIP events and road trips.',
        features: ['4x4 Drive', 'JBL Audio', '360° Camera', 'Powered Tailgate', 'Leather Cabin']
      },
      {
        name: 'Mahindra Thar LX 4x4',
        brand: 'Mahindra',
        model_year: 2024,
        registration_number: 'RJ-14-CG-6612',
        category: 'SUV',
        fuel_type: 'Diesel',
        transmission: 'Manual',
        seating_capacity: 4,
        price_per_day: 3400,
        mileage: '15.2 km/l',
        color: 'Napoli Deep Red',
        location: 'Jaipur',
        image_url: '/images/car-thar.jpg',
        description: 'Iconic adventure 4x4 SUV built for hills, desert trails, and unforgettable weekend getaways.',
        features: ['4x4 Low Ratio', 'Removable Hard Top', 'All-Terrain Tyres', 'Hill Hold Control', 'Android Auto']
      },
      {
        name: 'Hyundai Creta EV Prime',
        brand: 'Hyundai',
        model_year: 2026,
        registration_number: 'MH-12-EV-3108',
        category: 'EV',
        fuel_type: 'Electric',
        transmission: 'Automatic',
        seating_capacity: 5,
        price_per_day: 3100,
        mileage: '452 km/charge',
        color: 'Ceramic White',
        location: 'Mumbai',
        image_url: '/images/car-creta.jpg',
        description: 'Zero-emission electric SUV with fast DC charging, silent cabin, and connected navigation.',
        features: ['Fast Charging', '452 km Range', 'Regen Braking', 'Digital Cockpit', 'Zero Emissions']
      },
      {
        name: 'Honda City Corporate',
        brand: 'Honda',
        model_year: 2024,
        registration_number: 'KA-01-CH-8840',
        category: 'Sedan',
        fuel_type: 'Petrol',
        transmission: 'Manual',
        seating_capacity: 5,
        price_per_day: 1950,
        mileage: '18.4 km/l',
        color: 'Lunar Silver',
        location: 'Bengaluru',
        image_url: '/images/car-city.jpg',
        description: 'Clean business sedan tailored for airport transfers, client meetings, and smooth city travel.',
        features: ['Spacious Rear Legroom', 'Rear AC', 'ABS + EBD', 'Touchscreen', 'USB Fast Charge']
      }
    ];

    for (const c of cars) {
      await conn.execute(
        `INSERT IGNORE INTO cars
         (name, brand, model_year, registration_number, category, fuel_type, transmission,
          seating_capacity, price_per_day, mileage, color, location, image_url, description, features)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c.name, c.brand, c.model_year, c.registration_number, c.category, c.fuel_type,
          c.transmission, c.seating_capacity, c.price_per_day, c.mileage, c.color,
          c.location, c.image_url, c.description, JSON.stringify(c.features)
        ]
      );
    }

    const [carRows] = await conn.execute(`SELECT id, registration_number, price_per_day FROM cars`);
    const carByReg = Object.fromEntries(carRows.map((r) => [r.registration_number, r]));
    console.log(`[Seed] Fleet ready (${carRows.length} vehicles)`);

    // 3. Seed Sample Historical & Upcoming Bookings + Verified Payments
    const sampleBookings = [
      {
        code: 'SCR-2026-1001',
        user_id: aarav.id,
        car: carByReg['DL-01-CA-4821'],
        pickup: dateOffset(-65),
        ret: dateOffset(-62),
        days: 3,
        loc: 'New Delhi',
        status: 'completed',
        paid_days_ago: 66,
        method: 'UPI',
        order: 'order_seed_1001',
        pay: 'pay_seed_1001'
      },
      {
        code: 'SCR-2026-1002',
        user_id: priya.id,
        car: carByReg['MH-02-CB-7319'],
        pickup: dateOffset(-42),
        ret: dateOffset(-38),
        days: 4,
        loc: 'Mumbai',
        status: 'completed',
        paid_days_ago: 43,
        method: 'Card',
        order: 'order_seed_1002',
        pay: 'pay_seed_1002'
      },
      {
        code: 'SCR-2026-1003',
        user_id: rohan.id,
        car: carByReg['KA-03-CE-9045'],
        pickup: dateOffset(-25),
        ret: dateOffset(-21),
        days: 4,
        loc: 'Bengaluru',
        status: 'completed',
        paid_days_ago: 26,
        method: 'Netbanking',
        order: 'order_seed_1003',
        pay: 'pay_seed_1003'
      },
      {
        code: 'SCR-2026-1004',
        user_id: aarav.id,
        car: carByReg['DL-08-CF-5501'],
        pickup: dateOffset(-12),
        ret: dateOffset(-9),
        days: 3,
        loc: 'Jaipur',
        status: 'completed',
        paid_days_ago: 13,
        method: 'UPI',
        order: 'order_seed_1004',
        pay: 'pay_seed_1004'
      },
      {
        code: 'SCR-2026-1005',
        user_id: priya.id,
        car: carByReg['RJ-14-CG-6612'],
        pickup: dateOffset(3),
        ret: dateOffset(6),
        days: 3,
        loc: 'Jaipur',
        status: 'confirmed',
        paid_days_ago: 2,
        method: 'Card',
        order: 'order_seed_1005',
        pay: 'pay_seed_1005'
      },
      {
        code: 'SCR-2026-1006',
        user_id: rohan.id,
        car: carByReg['DL-04-CD-2190'],
        pickup: dateOffset(1),
        ret: dateOffset(3),
        days: 2,
        loc: 'New Delhi',
        status: 'confirmed',
        paid_days_ago: 1,
        method: 'UPI',
        order: 'order_seed_1006',
        pay: 'pay_seed_1006'
      }
    ];

    for (const b of sampleBookings) {
      if (!b.car) continue;
      const [[exists]] = await conn.execute(`SELECT id FROM bookings WHERE booking_code = ?`, [b.code]);
      if (exists) continue;

      const rate = Number(b.car.price_per_day);
      const subtotal = rate * b.days;
      const tax = Math.round(subtotal * 0.18 * 100) / 100;
      const total = subtotal + tax;

      const [res] = await conn.execute(
        `INSERT INTO bookings
         (booking_code, user_id, car_id, pickup_date, return_date, pickup_location, dropoff_location,
          total_days, price_per_day, subtotal, tax_amount, total_amount, status, payment_status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', DATE_SUB(NOW(), INTERVAL ? DAY))`,
        [b.code, b.user_id, b.car.id, b.pickup, b.ret, b.loc, b.loc, b.days, rate, subtotal, tax, total, b.status, b.paid_days_ago]
      );

      await conn.execute(
        `INSERT IGNORE INTO payments
         (booking_id, user_id, razorpay_order_id, razorpay_payment_id, razorpay_signature,
          amount, currency, payment_method, mode, status, paid_at, created_at)
         VALUES (?, ?, ?, ?, 'seeded_verified_signature', ?, 'INR', ?, 'demo', 'paid',
                 DATE_SUB(NOW(), INTERVAL ? DAY), DATE_SUB(NOW(), INTERVAL ? DAY))`,
        [res.insertId, b.user_id, b.order, b.pay, total, b.method, b.paid_days_ago, b.paid_days_ago]
      );
    }

    // 4. Seed Reviews on Completed Bookings
    const [[b1]] = await conn.execute(`SELECT id, user_id, car_id FROM bookings WHERE booking_code = 'SCR-2026-1001'`);
    const [[b2]] = await conn.execute(`SELECT id, user_id, car_id FROM bookings WHERE booking_code = 'SCR-2026-1002'`);
    const [[b3]] = await conn.execute(`SELECT id, user_id, car_id FROM bookings WHERE booking_code = 'SCR-2026-1003'`);
    const [[b4]] = await conn.execute(`SELECT id, user_id, car_id FROM bookings WHERE booking_code = 'SCR-2026-1004'`);

    const reviews = [
      [b1, 5, 'Spotless Creta, effortless online booking, and instant Razorpay payment confirmation. Truly stress-free highway drive!'],
      [b2, 5, 'Honda City Hybrid mileage was unbelievable. Picked up right on time with transparent GST fare breakdown.'],
      [b3, 4, 'Perfect 7-seater Innova for our family weekend trip. Clean interiors and responsive customer support.'],
      [b4, 5, 'Fortuner Legender arrived showroom-fresh! Best rental experience we have had for a wedding trip in Jaipur.']
    ];

    for (const [bk, rating, comment] of reviews) {
      if (!bk) continue;
      await conn.execute(
        `INSERT IGNORE INTO reviews (booking_id, user_id, car_id, rating, comment) VALUES (?, ?, ?, ?, ?)`,
        [bk.id, bk.user_id, bk.car_id, rating, comment]
      );
    }

    console.log('[Seed] Completed successfully!');
    console.log('--------------------------------------------------');
    console.log('  Demo Admin    : admin@smartcar.in / Admin@123');
    console.log('  Demo Customer : aarav@example.com / Customer@123');
    console.log('  Demo Customer : priya@example.com / Customer@123');
    console.log('--------------------------------------------------');
  } catch (err) {
    console.error('[Seed] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}

seed();
