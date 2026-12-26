-- =====================================================================
-- Smart Car Rental Booking System - MySQL Database Schema
-- Charset: utf8mb4 (supports English + Hindi Unicode cleanly)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS smart_car_rental
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smart_car_rental;

-- Drop tables in dependency order if re-initializing (uncomment if needed)
-- DROP TABLE IF EXISTS reviews;
-- DROP TABLE IF EXISTS payments;
-- DROP TABLE IF EXISTS bookings;
-- DROP TABLE IF EXISTS cars;
-- DROP TABLE IF EXISTS users;

-- ---------------------------------------------------------------------
-- 1. USERS TABLE (Customers & Admins)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  preferred_lang ENUM('en', 'hi') NOT NULL DEFAULT 'en',
  license_number VARCHAR(50) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. CARS TABLE (Fleet Inventory with Soft Archive)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cars (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  brand VARCHAR(80) NOT NULL,
  model_year YEAR NOT NULL,
  registration_number VARCHAR(30) NOT NULL UNIQUE,
  category ENUM('Hatchback', 'Sedan', 'SUV', 'MUV', 'Luxury', 'EV') NOT NULL DEFAULT 'Sedan',
  fuel_type ENUM('Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG') NOT NULL,
  transmission ENUM('Manual', 'Automatic') NOT NULL DEFAULT 'Manual',
  seating_capacity TINYINT UNSIGNED NOT NULL,
  price_per_day DECIMAL(10, 2) NOT NULL,
  mileage VARCHAR(40) NULL,
  color VARCHAR(40) NULL,
  location VARCHAR(100) NOT NULL DEFAULT 'New Delhi',
  image_url VARCHAR(500) NULL,
  description TEXT NULL,
  features JSON NULL,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_cars_filter (is_archived, fuel_type, seating_capacity, price_per_day),
  INDEX idx_cars_category (category),
  INDEX idx_cars_location (location)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. BOOKINGS TABLE (Date-wise Reservation with Overlap Protection)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_code VARCHAR(24) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  car_id INT NOT NULL,
  pickup_date DATE NOT NULL,
  return_date DATE NOT NULL,
  pickup_location VARCHAR(150) NOT NULL,
  dropoff_location VARCHAR(150) NOT NULL,
  total_days INT UNSIGNED NOT NULL,
  price_per_day DECIMAL(10, 2) NOT NULL,
  subtotal DECIMAL(10, 2) NOT NULL,
  tax_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(10, 2) NOT NULL,
  status ENUM('pending', 'confirmed', 'ongoing', 'completed', 'cancelled', 'expired') NOT NULL DEFAULT 'pending',
  payment_status ENUM('unpaid', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'unpaid',
  notes TEXT NULL,
  pending_expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_car FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE RESTRICT,
  CONSTRAINT chk_booking_dates CHECK (return_date > pickup_date),
  INDEX idx_bookings_availability (car_id, status, pickup_date, return_date),
  INDEX idx_bookings_user (user_id, created_at),
  INDEX idx_bookings_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. PAYMENTS TABLE (Razorpay Orders & Cryptographic Verification Logs)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  user_id INT NOT NULL,
  razorpay_order_id VARCHAR(100) NOT NULL UNIQUE,
  razorpay_payment_id VARCHAR(100) NULL UNIQUE,
  razorpay_signature VARCHAR(255) NULL,
  amount DECIMAL(10, 2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  payment_method VARCHAR(50) NULL,
  mode ENUM('razorpay', 'demo') NOT NULL DEFAULT 'razorpay',
  status ENUM('created', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'created',
  failure_reason VARCHAR(255) NULL,
  paid_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE RESTRICT,
  CONSTRAINT fk_payments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_payments_booking (booking_id),
  INDEX idx_payments_status (status, paid_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5. REVIEWS TABLE (Customer Ratings & Feedback)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NULL UNIQUE,
  user_id INT NOT NULL,
  car_id INT NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reviews_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_car FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE,
  CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5),
  INDEX idx_reviews_car (car_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
