const ORS_BASE = 'https://api.openrouteservice.org/v2/directions/driving-car/geojson';

export async function getRoute(
  fromLat: number,
  fromLon: number,
  toLat: number,
  toLon: number,
): Promise<{ coordinates: { latitude: number; longitude: number }[]; distance: number; duration: number } | null> {
  try {
    const apiKey = process.env.EXPO_PUBLIC_HEIGIT_OPENROUTE_SERVICE_API_KEY;
    if (!apiKey) return null;

    const res = await fetch(ORS_BASE, {
      method: 'POST',
      headers: {
        Authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        coordinates: [
          [fromLon, fromLat],
          [toLon, toLat],
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.features?.[0]) return null;
    const feature = data.features[0];
    const coords = feature.geometry.coordinates.map((c: number[]) => ({
      latitude: c[1],
      longitude: c[0],
    }));
    return {
      coordinates: coords,
      distance: feature.properties.summary.distance,
      duration: feature.properties.summary.duration,
    };
  } catch {
    return null;
  }
}
