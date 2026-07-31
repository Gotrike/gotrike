const trackingService = {
  startTracking: async (bookingId: string) => {
    try {
      // Will implement after backend endpoint is ready
      console.log('Start tracking:', bookingId);
    } catch (error) {
      throw error;
    }
  },

  stopTracking: async (bookingId: string) => {
    try {
      // Will implement after backend endpoint is ready
      console.log('Stop tracking:', bookingId);
    } catch (error) {
      throw error;
    }
  },

  updateLocation: async (bookingId: string, latitude: number, longitude: number) => {
    try {
      // Will implement after backend endpoint is ready
      console.log('Update location:', { bookingId, latitude, longitude });
    } catch (error) {
      throw error;
    }
  },
};

export default trackingService;
