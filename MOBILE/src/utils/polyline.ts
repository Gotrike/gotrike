export function encodeGooglePolyline(
  coordinates: { latitude: number; longitude: number }[]
): string {
  let encoded = '';
  let prevLat = 0;
  let prevLng = 0;

  const encodeValue = (val: number): string => {
    let transformed = val < 0 ? ~(val << 1) : (val << 1);
    let str = '';
    while (transformed >= 0x20) {
      str += String.fromCharCode((0x20 | (transformed & 0x1f)) + 63);
      transformed >>= 5;
    }
    str += String.fromCharCode(transformed + 63);
    return str;
  };

  for (const coord of coordinates) {
    const lat = Math.round(coord.latitude * 1e5);
    const lng = Math.round(coord.longitude * 1e5);

    const deltaLat = lat - prevLat;
    const deltaLng = lng - prevLng;

    encoded += encodeValue(deltaLat);
    encoded += encodeValue(deltaLng);

    prevLat = lat;
    prevLng = lng;
  }

  return encoded;
}

export function decodeGooglePolyline(
  encoded: string,
): { latitude: number; longitude: number }[] {
  const coordinates: { latitude: number; longitude: number }[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte: number;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    result = 0;
    shift = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    coordinates.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }

  return coordinates;
}

export function getBookingRouteCoordinates(
  routePolyline?: string | null,
  pickup?: { latitude: number; longitude: number } | null,
  dropoff?: { latitude: number; longitude: number } | null,
): { latitude: number; longitude: number }[] {
  if (routePolyline?.trim()) {
    try {
      const decoded = decodeGooglePolyline(routePolyline.trim());
      if (decoded.length > 1) return decoded;
    } catch {
      // fall through
    }
  }

  if (pickup && dropoff) {
    return [
      { latitude: pickup.latitude, longitude: pickup.longitude },
      { latitude: dropoff.latitude, longitude: dropoff.longitude },
    ];
  }

  return [];
}
