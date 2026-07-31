// Example usage for mobile socket service in React Native

import { useEffect, useState } from 'react';
import socketService from '@/services/socketService';

export const useSocketConnection = () => {
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const connect = async () => {
      await socketService.connect();
      setIsConnected(true);
    };

    connect();

    return () => {
      socketService.disconnect();
      setIsConnected(false);
    };
  }, []);

  return isConnected;
};

// Example: Passenger booking flow
export const usePassengerBooking = () => {
  const [booking, setBooking] = useState(null);
  const [driverStatus, setDriverStatus] = useState(null);

  useEffect(() => {
    // Listen to booking created
    socketService.onBookingCreated((data) => {
      setBooking(data);
    });

    // Listen to booking accepted
    socketService.onBookingAccepted((data) => {
      console.log('Driver accepted:', data);
      setBooking((prev) => ({ ...prev, status: 'accepted' }));
    });

    // Listen to driver arriving
    socketService.onDriverArriving((data) => {
      console.log('Driver arriving:', data);
      setBooking((prev) => ({ ...prev, status: 'arriving' }));
    });

    // Listen to driver location update
    socketService.onLocationUpdate((data) => {
      setDriverStatus(data);
    });

    // Listen to booking completed
    socketService.onBookingCompleted((data) => {
      console.log('Booking completed:', data);
      setBooking((prev) => ({ ...prev, status: 'completed' }));
    });

    return () => {
      socketService.removeListener('booking:created');
      socketService.removeListener('booking:accepted');
      socketService.removeListener('booking:driver-arriving');
      socketService.removeListener('driver:location-update');
      socketService.removeListener('booking:completed');
    };
  }, []);

  return { booking, driverStatus };
};

// Example: Driver availability flow
export const useDriverStatus = () => {
  const [bookingRequests, setBookingRequests] = useState([]);
  const [activeBooking, setActiveBooking] = useState(null);

  useEffect(() => {
    // Come online with current location
    // In real app, get from geolocation
    socketService.driverOnline(10.123, 123.456);

    // Listen to new booking requests
    socketService.onNewBookingRequest((data) => {
      setBookingRequests((prev) => [...prev, data]);
    });

    // Listen to booking accepted (other driver took it)
    socketService.onBookingAccepted((data) => {
      setBookingRequests((prev) =>
        prev.filter((req) => req.bookingId !== data.bookingId)
      );
    });

    return () => {
      socketService.driverOffline();
      socketService.removeListener('booking:new-request');
      socketService.removeListener('booking:accepted');
    };
  }, []);

  const acceptBooking = (bookingId) => {
    socketService.acceptBooking(bookingId);
    setActiveBooking(bookingId);
  };

  const arrivedAtPickup = () => {
    socketService.driverArriving(activeBooking);
  };

  const updateLocation = (latitude, longitude) => {
    socketService.updateDriverLocation(latitude, longitude, activeBooking);
  };

  const completeRide = (fare, distance) => {
    socketService.completeBooking(activeBooking, fare, distance);
    setActiveBooking(null);
  };

  return {
    bookingRequests,
    acceptBooking,
    arrivedAtPickup,
    updateLocation,
    completeRide,
  };
};

// Example: Usage in a component
export default function DriverScreen() {
  useSocketConnection();
  const { bookingRequests, acceptBooking, completeRide } = useDriverStatus();

  return (
    <View>
      {bookingRequests.map((request) => (
        <TouchableOpacity key={request.bookingId} onPress={() => acceptBooking(request.bookingId)}>
          <Text>Accept ride to {request.dropoff.address}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}
