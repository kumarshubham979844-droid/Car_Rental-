const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[0-9\s-]{8,16}$/;

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { full_name, email, password, phone, preferred_lang = 'en', license_number = null } = req.body || {};

    if (!full_name || String(full_name).trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
    }
    if (!email || !EMAIL_REGEX.test(String(email).trim())) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }
    if (!phone || !PHONE_REGEX.test(String(phone).trim())) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
    }

    const existing = await User.findByEmail(String(email));
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const password_hash = await bcrypt.hash(String(password), 12);
    const user = await User.create({
      full_name: String(full_name),
      email: String(email),
      password_hash,
      phone: String(phone),
      role: 'customer', // Always force customer role on public signup
      preferred_lang: preferred_lang === 'hi' ? 'hi' : 'en',
      license_number: license_number ? String(license_number) : null
    });

    const token = signToken(user);
    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const userRow = await User.findByEmail(String(email));
    if (!userRow || !userRow.is_active) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const matches = await bcrypt.compare(String(password), userRow.password_hash);
    if (!matches) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const { password_hash, ...safeUser } = userRow;
    const token = signToken(safeUser);

    return res.json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: safeUser
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  return res.json({ success: true, user: req.user });
});

// PUT /api/auth/profile
router.put('/profile', authenticate, async (req, res, next) => {
  try {
    const { full_name, phone, license_number } = req.body || {};
    if (!full_name || String(full_name).trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
    }
    if (!phone || !PHONE_REGEX.test(String(phone).trim())) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
    }

    const updated = await User.updateProfile(req.user.id, {
      full_name: String(full_name),
      phone: String(phone),
      license_number: license_number ? String(license_number) : null
    });

    return res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: updated
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/language
router.patch('/language', authenticate, async (req, res, next) => {
  try {
    const lang = req.body && req.body.lang === 'hi' ? 'hi' : 'en';
    await User.updateLanguage(req.user.id, lang);
    return res.json({ success: true, preferred_lang: lang });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
