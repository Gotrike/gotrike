# Socket.io Implementation Guide

## Overview
Real-time communication system for GOTRIKE using Socket.io to handle:
- Driver location tracking
- Live booking requests and updates
- Real-time messaging
- Notifications
- Driver status management

## Architecture

### Backend
- **File**: `BACKEND/src/config/socket.js`
- **Port**: `3001` (configurable via `SOCKET_PORT`)
- **Authentication**: JWT token-based via `socket.handshake.auth.token`

### Features
1. **Driver Management**
   - Come online/offline with location
   - Real-time location updates during rides
   - Automatic offline on disconnect

2. **Booking System**
   - Passengers request rides (broadcasted to all online drivers)
   - Drivers accept bookings
   - Real-time booking status updates (arriving, picked up, completed)
   - Both parties receive notifications

3. **Location Tracking**
   - Driver sends location updates during active booking
   - GPS points saved to database
   - Passenger receives live driver location in real-time

4. **Messaging**
   - Direct messages between driver and passenger
   - Real-time delivery

5. **Notifications**
   - Mark notifications as read
   - User-specific notification delivery

## Frontend Integration

### Mobile (React Native)
**Service File**: `MOBILE/src/services/socketService.ts`

```typescript
import socketService from '@/services/socketService';

// Initialize on app launch
await socketService.connect();

// Passenger: Request a ride
socketService.requestRide({
  pickupLatitude: 10.123,
  pickupLongitude: 123.456,
  dropoffLatitude: 10.789,
  dropoffLongitude: 123.987,
  pickupAddress: "Start Location",
  dropoffAddress: "End Location",
});

// Listen to booking created
socketService.onBookingCreated((data) => {
  console.log('Booking created:', data);
});

// Driver: Come online
socketService.driverOnline(10.123, 123.456);

// Driver: Update location
socketService.updateDriverLocation(10.125, 123.458, bookingId);

// Listen to new booking requests
socketService.onNewBookingRequest((data) => {
  // Show new booking to driver
});

// Driver: Accept booking
socketService.acceptBooking(bookingId);

// Disconnect on app close
socketService.disconnect();
```

### Web (Next.js)
**Service File**: `WEB/src/services/socketService.ts`

Similar API to mobile, connect with token:
```typescript
import socketService from '@/services/socketService';

const token = localStorage.getItem('authToken');
socketService.connect(token);

// Same methods as mobile version
```

## Event Reference

### Driver Events
- `driver:online` - Driver comes online
- `driver:offline` - Driver goes offline  
- `driver:location-update` - Send location update
- `driver:status-changed` - Listen to status changes

### Booking Events
- `booking:request` - Passenger requests ride
- `booking:accept` - Driver accepts booking
- `booking:arriving` - Driver arriving at pickup
- `booking:picked-up` - Passenger picked up
- `booking:complete` - Ride completed
- `booking:cancel` - Booking cancelled

### Messaging Events
- `message:send` - Send message
- `message:received` - Listen for messages

### Notification Events
- `notification:mark-read` - Mark notification as read
- `notification:marked-read` - Listen for marked read confirmation

## Database Updates

All events update the database:
- `users` - User account info
- `driver_profiles` - Driver status, location
- `bookings` - Booking status
- `booking_tracking` - GPS points
- `booking_status_history` - Status changes (can be extended)

## Setup

1. **Backend**:
   ```bash
   cd BACKEND
   npm install
   npm run dev
   ```

2. **Update .env**:
   ```
   SOCKET_PORT=3001
   JWT_SECRET=your_secret_key
   ```

3. **Mobile/Web**:
   - Install dependencies: `npm install`
   - Set `EXPO_PUBLIC_SOCKET_URL` or `NEXT_PUBLIC_SOCKET_URL` in `.env`

## Error Handling

All services emit `error` events:
```typescript
socket.on('error', (error) => {
  console.error('Socket error:', error);
});
```

## Performance Considerations

1. **Location Updates**: Throttle to ~2-3 second intervals to reduce server load
2. **Scaling**: Use Redis adapter for multiple server instances
3. **Cleanup**: Always disconnect on logout to free resources

## Security

- JWT tokens required for connection
- Auto-disconnect and set offline on token expiry
- User can only receive messages in their rooms (`user:{userId}`, `role:{role}`)
