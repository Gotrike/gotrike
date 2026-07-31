-- =====================================================
-- GOTRIKE DATABASE SCHEMA
-- PostgreSQL
-- Complete Schema
-- =====================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =====================================================
-- USERS
-- Stores all accounts in the system
-- Roles:
-- passenger, driver, admin
-- =====================================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,

    password_hash TEXT NOT NULL,

    role VARCHAR(20) NOT NULL CHECK (
        role IN ('passenger', 'driver', 'admin')
    ),

    is_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    verification_token TEXT,
    verification_code VARCHAR(6),
    reset_token TEXT,
    reset_token_expires TIMESTAMP,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE users IS 'Stores all system accounts';

-- Remove unused verification columns (OTP is handled in-memory now)
ALTER TABLE users DROP COLUMN IF EXISTS verification_token;
ALTER TABLE users DROP COLUMN IF EXISTS verification_code;
ALTER TABLE users DROP COLUMN IF EXISTS reset_token;
ALTER TABLE users DROP COLUMN IF EXISTS reset_token_expires;


-- Make valid_id_id nullable in driver_profiles (not collected during registration)
ALTER TABLE driver_profiles ALTER COLUMN valid_id_id DROP NOT NULL;

-- =====================================================
-- VALID IDS
-- Admin-managed list of accepted IDs
-- =====================================================

CREATE TABLE valid_ids (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name VARCHAR(100) NOT NULL UNIQUE,

    description TEXT,

    is_active BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE valid_ids IS
'Stores valid government IDs accepted for verification';

-- Insert common valid government-issued IDs into the valid_ids table
-- This table is used to store accepted ID types for verification purposes

INSERT INTO valid_ids (name) VALUES
('National ID'),
('Driver''s License'),
('Passport'),
('SSS ID'),
('PhilHealth ID'),
('Postal ID'),
('Voter''s ID'),
('UMID'),
('PRC ID'),
('Student ID'),
('Senior Citizen ID');
-- =====================================================
-- PASSENGER PROFILES
-- Passenger information
-- =====================================================

CREATE TABLE passenger_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    last_name VARCHAR(100) NOT NULL,
    birthdate DATE,
    address TEXT,
    -- Government ID Verification
    valid_id_id UUID REFERENCES valid_ids(id),

    id_number VARCHAR(100),

    id_front_image_url TEXT,

    id_back_image_url TEXT,

    id_expiration_date DATE,

    is_verified BOOLEAN DEFAULT FALSE,

    profile_picture TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE passenger_profiles IS 'Stores passenger information';

-- =====================================================
-- DRIVER PROFILES
-- Driver information and verification
-- =====================================================

CREATE TABLE driver_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    last_name VARCHAR(100) NOT NULL,
    birthdate DATE,
    address TEXT,
    profile_picture TEXT,

    -- Government ID Verification
    valid_id_id UUID REFERENCES valid_ids(id),

    id_number VARCHAR(100),

    id_front_image_url TEXT,

    id_back_image_url TEXT,

    id_expiration_date DATE,

    is_verified BOOLEAN DEFAULT FALSE,

    -- Driver Availability
    is_online BOOLEAN DEFAULT FALSE,

    -- Driver Current Location
    current_latitude DECIMAL(10,8),
    current_longitude DECIMAL(11,8),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE driver_profiles IS 'Stores driver information and verification';

-- =====================================================
-- VEHICLES
-- Tricycle information
-- =====================================================

CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    driver_id UUID NOT NULL REFERENCES driver_profiles(user_id) ON DELETE CASCADE,

    plate_number VARCHAR(50) UNIQUE NOT NULL,

    vehicle_number VARCHAR(50),

    color VARCHAR(50),

    capacity INTEGER DEFAULT 4,

    status VARCHAR(30) DEFAULT 'active' CHECK (
        status IN ('active', 'inactive', 'maintenance')
    ),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE vehicles IS 'Stores tricycle information';

-- =====================================================
-- SAVED LOCATIONS
-- Passenger favorite locations
-- =====================================================

CREATE TABLE saved_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    passenger_id UUID NOT NULL REFERENCES passenger_profiles(user_id) ON DELETE CASCADE,

    name VARCHAR(100) NOT NULL,

    address TEXT,

    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE saved_locations IS 'Passenger saved locations';

-- =====================================================
-- BOOKINGS
-- Main booking table with Google Maps integration
-- =====================================================

CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    passenger_id UUID NOT NULL REFERENCES passenger_profiles(user_id),

    driver_id UUID REFERENCES driver_profiles(user_id),

    vehicle_id UUID REFERENCES vehicles(id),

    pickup_address TEXT NOT NULL,

    dropoff_address TEXT NOT NULL,

    pickup_latitude DECIMAL(10,8),
    pickup_longitude DECIMAL(11,8),

    dropoff_latitude DECIMAL(10,8),
    dropoff_longitude DECIMAL(11,8),

    fare DECIMAL(10,2),

    distance_km DECIMAL(10,2),

    -- Google Maps route details
    google_distance_meters INTEGER,
    google_duration_seconds INTEGER,
    route_polyline TEXT,

    status VARCHAR(30) DEFAULT 'pending' CHECK (
        status IN (
            'pending',
            'accepted',
            'arriving',
            'picked_up',
            'completed',
            'cancelled'
        )
    ),

    booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    completed_at TIMESTAMP
);

COMMENT ON TABLE bookings IS 'Stores passenger bookings with Google Maps route data';

-- =====================================================
-- RIDE REQUESTS
-- Passenger→driver requests and driver→passenger offers
-- =====================================================

CREATE TABLE ride_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    driver_id UUID NOT NULL REFERENCES driver_profiles(user_id) ON DELETE CASCADE,
    passenger_id UUID NOT NULL REFERENCES passenger_profiles(user_id) ON DELETE CASCADE,

    initiator VARCHAR(20) NOT NULL CHECK (
        initiator IN ('passenger', 'driver')
    ),

    status VARCHAR(20) DEFAULT 'pending' CHECK (
        status IN ('pending', 'accepted', 'rejected', 'cancelled', 'expired')
    ),

    message TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    responded_at TIMESTAMP,

    UNIQUE(booking_id, driver_id)
);

COMMENT ON TABLE ride_requests IS
'Passenger ride requests to drivers and driver offers to passengers';

CREATE INDEX idx_ride_requests_booking
ON ride_requests(booking_id);

CREATE INDEX idx_ride_requests_driver
ON ride_requests(driver_id);

CREATE INDEX idx_ride_requests_passenger
ON ride_requests(passenger_id);

CREATE INDEX idx_ride_requests_status
ON ride_requests(status);

-- =====================================================
-- BOOKING STATUS HISTORY
-- Booking timeline/history
-- =====================================================

CREATE TABLE booking_status_history (
    id BIGSERIAL PRIMARY KEY,

    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,

    status VARCHAR(30) NOT NULL,

    notes TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE booking_status_history IS 'Tracks booking status changes';

-- =====================================================
-- BOOKING TRACKING
-- GPS tracking history
-- =====================================================

CREATE TABLE booking_tracking (
    id BIGSERIAL PRIMARY KEY,

    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,

    latitude DECIMAL(10,8) NOT NULL,

    longitude DECIMAL(11,8) NOT NULL,

    speed DECIMAL(10,2),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE booking_tracking IS 'Stores GPS tracking points';

-- =====================================================
-- PAYMENTS
-- Booking payments
-- =====================================================

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    booking_id UUID NOT NULL REFERENCES bookings(id),

    amount DECIMAL(10,2) NOT NULL,

    payment_method VARCHAR(30) CHECK (
        payment_method IN (
            'cash',
            'gcash',
            'maya',
            'card'
        )
    ),

    payment_status VARCHAR(30) DEFAULT 'pending' CHECK (
        payment_status IN (
            'pending',
            'paid',
            'failed'
        )
    ),

    paid_at TIMESTAMP
);

COMMENT ON TABLE payments IS 'Stores payment information';

-- =====================================================
-- REVIEWS
-- Passenger reviews for drivers
-- =====================================================

CREATE TABLE reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    booking_id UUID NOT NULL REFERENCES bookings(id),

    passenger_id UUID NOT NULL REFERENCES passenger_profiles(user_id),

    driver_id UUID NOT NULL REFERENCES driver_profiles(user_id),

    rating INTEGER CHECK (
        rating >= 1 AND rating <= 5
    ),

    comment TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE reviews IS 'Stores ratings and reviews';

-- =====================================================
-- FARE SETTINGS
-- Municipality-configurable fare policy
-- =====================================================

CREATE TABLE fare_settings (
    id SERIAL PRIMARY KEY,

    base_fare DECIMAL(10, 2) NOT NULL,
    base_distance_km DECIMAL(10, 2) NOT NULL,
    additional_fare_per_km DECIMAL(10, 2) NOT NULL,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE fare_settings IS 'Configurable base fare, base distance, and per-km rate';

INSERT INTO fare_settings (base_fare, base_distance_km, additional_fare_per_km)
VALUES (25, 2, 5);

-- =====================================================
-- NOTIFICATIONS
-- User notifications
-- =====================================================

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    title VARCHAR(255) NOT NULL,

    message TEXT NOT NULL,

    type VARCHAR(50),

    reference_id UUID,

    is_read BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE notifications IS 'Stores notifications';

-- =====================================================
-- EMERGENCY CONTACTS
-- Passenger emergency contacts
-- =====================================================

CREATE TABLE emergency_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    passenger_id UUID NOT NULL REFERENCES passenger_profiles(user_id) ON DELETE CASCADE,

    name VARCHAR(100) NOT NULL,

    phone VARCHAR(20) NOT NULL,

    relationship VARCHAR(50)
);

COMMENT ON TABLE emergency_contacts IS 'Stores emergency contacts';

-- =====================================================
-- PERFORMANCE INDEXES
-- =====================================================

CREATE INDEX idx_users_role
ON users(role);

CREATE INDEX idx_bookings_passenger
ON bookings(passenger_id);

CREATE INDEX idx_bookings_driver
ON bookings(driver_id);

CREATE INDEX idx_bookings_status
ON bookings(status);

CREATE INDEX idx_tracking_booking
ON booking_tracking(booking_id);

CREATE INDEX idx_notifications_user
ON notifications(user_id);

CREATE INDEX idx_notifications_reference
ON notifications(reference_id);

-- Migration for existing databases
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS type VARCHAR(50);
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS reference_id UUID;

CREATE INDEX idx_payments_booking
ON payments(booking_id);

CREATE INDEX idx_driver_online
ON driver_profiles(is_online);

CREATE INDEX idx_driver_location
ON driver_profiles(current_latitude, current_longitude);

-- Run this if ride_requests table is missing (added for passenger/driver request flow)

CREATE TABLE IF NOT EXISTS ride_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    driver_id UUID NOT NULL REFERENCES driver_profiles(user_id) ON DELETE CASCADE,
    passenger_id UUID NOT NULL REFERENCES passenger_profiles(user_id) ON DELETE CASCADE,

    initiator VARCHAR(20) NOT NULL CHECK (
        initiator IN ('passenger', 'driver')
    ),

    status VARCHAR(20) DEFAULT 'pending' CHECK (
        status IN ('pending', 'accepted', 'rejected', 'cancelled', 'expired')
    ),

    message TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    responded_at TIMESTAMP,

    UNIQUE(booking_id, driver_id)
);

COMMENT ON TABLE ride_requests IS
'Passenger ride requests to drivers and driver offers to passengers';

CREATE INDEX IF NOT EXISTS idx_ride_requests_booking ON ride_requests(booking_id);
CREATE INDEX IF NOT EXISTS idx_ride_requests_driver ON ride_requests(driver_id);
CREATE INDEX IF NOT EXISTS idx_ride_requests_passenger ON ride_requests(passenger_id);
CREATE INDEX IF NOT EXISTS idx_ride_requests_status ON ride_requests(status);

-- =====================================================
-- END OF GOTRIKE DATABASE SCHEMA
-- =====================================================
