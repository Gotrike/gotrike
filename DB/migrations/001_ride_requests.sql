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
