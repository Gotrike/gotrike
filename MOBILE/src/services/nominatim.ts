import * as Location from 'expo-location';

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';
const NOMINATIM_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'GoTrike/1.0 (contact@gotrike.app)',
};

function pushUnique(parts: string[], value?: string) {
  const v = String(value ?? '').trim();
  if (!v) return;
  if (parts.some((p) => p.toLowerCase() === v.toLowerCase())) return;
  parts.push(v);
}

function buildCleanAddress(address: Record<string, string>): string {
  const parts: string[] = [];
  const street = [address.house_number, address.road].filter(Boolean).join(' ').trim() || address.road;
  const barangay = address.neighbourhood || address.suburb || address.village || address.hamlet || address.quarter || address.city_district;
  const municipality = address.city || address.town || address.municipality;
  const province = address.province || address.state_district || address.county;
  const region = address.state || address.region;

  pushUnique(parts, street);
  pushUnique(parts, barangay);
  pushUnique(parts, municipality);
  pushUnique(parts, province);
  pushUnique(parts, region);
  pushUnique(parts, address.postcode);
  pushUnique(parts, address.country);

  return parts.join(', ').slice(0, 500);
}

// Rate limiting: Nominatim requires max 1 request per second
let lastRequestTime = 0;

async function rateLimitedFetch(url: string): Promise<any> {
  const now = Date.now();
  const elapsed = now - lastRequestTime;
  if (elapsed < 1100) {
    await new Promise((r) => setTimeout(r, 1100 - elapsed));
  }
  lastRequestTime = Date.now();

  const response = await fetch(url, { headers: NOMINATIM_HEADERS });

  if (!response.ok) {
    throw new Error(`Nominatim error: ${response.status}`);
  }

  return response.json();
}

const ABRA_VIEWBOX = '120.461332,17.974572,121.124678,17.145472';

export async function searchByQuery(query: string): Promise<{ lat: number; lon: number; displayName: string }[]> {
  try {
    const data = await rateLimitedFetch(
      `${NOMINATIM_BASE}/search?q=${encodeURIComponent(query)}&format=json&limit=8&addressdetails=1&viewbox=${ABRA_VIEWBOX}&bounded=1`
    );
    return (data || []).map((item: any) => ({
      lat: parseFloat(item.lat),
      lon: parseFloat(item.lon),
      displayName: item.address ? buildCleanAddress(item.address) : item.display_name,
    }));
  } catch {
    return [];
  }
}

export async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  // Try Nominatim first
  try {
    const url = `${NOMINATIM_BASE}/reverse?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}&format=json&addressdetails=1`;
    const data = await rateLimitedFetch(url);
    if (data?.address) {
      const clean = buildCleanAddress(data.address);
      if (clean) return clean;
    }
    if (data?.display_name) return data.display_name.slice(0, 500);
  } catch { /* fall through */ }

  // Fallback to Expo geocoding
  try {
    const rows = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
    const r = rows[0];
    if (r) {
      const parts: string[] = [];
      pushUnique(parts, [r.streetNumber, r.street].filter(Boolean).join(' ').trim());
      pushUnique(parts, r.district);
      pushUnique(parts, r.subregion);
      pushUnique(parts, r.city);
      pushUnique(parts, r.region);
      pushUnique(parts, r.postalCode);
      pushUnique(parts, r.country);
      return parts.join(', ').slice(0, 500);
    }
  } catch { /* fall through */ }

  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
}
