/**
 * Decode a Google Maps encoded polyline string into [lat, lng] pairs.
 */
export function decodeGooglePolyline(encoded: string): [number, number][] {
  const coordinates: [number, number][] = [];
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

    coordinates.push([lat / 1e5, lng / 1e5]);
  }

  return coordinates;
}

export function getRoutePositions(
  routePolyline?: string,
  pickup?: { lat: number; lng: number } | null,
  dropoff?: { lat: number; lng: number } | null
): [number, number][] {
  if (routePolyline?.trim()) {
    try {
      const decoded = decodeGooglePolyline(routePolyline.trim());
      if (decoded.length > 1) return decoded;
    } catch {
      // fall through to straight line
    }
  }

  if (pickup && dropoff) {
    return [
      [pickup.lat, pickup.lng],
      [dropoff.lat, dropoff.lng],
    ];
  }

  return [];
}
