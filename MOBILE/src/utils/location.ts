import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { reverseGeocode } from '../services/nominatim';

export interface LocationUpdate {
  latitude: number;
  longitude: number;
  heading: number | null;
}

export async function requestLocationPermission(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === 'granted';
}

export function normalizeHeading(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/** Map marker rotation — arrow art points opposite geographic north at rotation 0. */
export function markerHeadingRotation(heading: number): number {
  return normalizeHeading(heading + 180);
}

/** Smallest angle difference between two headings in degrees. */
export function headingDelta(a: number, b: number): number {
  const d = Math.abs(normalizeHeading(a) - normalizeHeading(b)) % 360;
  return d > 180 ? 360 - d : d;
}

/** Exponential moving average — large jumps snap instantly. */
export function smoothHeading(prev: number, next: number): number {
  let delta = next - prev;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  const alpha = Math.abs(delta) > 45 ? 1 : 0.25;
  let smoothed = prev + delta * alpha;
  if (smoothed < 0) smoothed += 360;
  if (smoothed >= 360) smoothed -= 360;
  return smoothed;
}

function readCompassHeading(h: Location.LocationHeadingObject): number | null {
  const trueH = h.trueHeading;
  const magH = h.magHeading;
  if (trueH >= 0) return normalizeHeading(trueH);
  if (magH >= 0) return normalizeHeading(magH);
  return null;
}

/** Bearing in degrees (0 = north) from point a to b. */
export function bearingBetween(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const φ1 = (a.latitude * Math.PI) / 180;
  const φ2 = (b.latitude * Math.PI) / 180;
  const Δλ = ((b.longitude - a.longitude) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return normalizeHeading((Math.atan2(y, x) * 180) / Math.PI);
}

/** Bearing toward a point `lookahead` steps ahead on the route polyline. */
export function routeLookaheadHeading(
  driver: { latitude: number; longitude: number },
  route: { latitude: number; longitude: number }[],
  lookahead = 5,
): number | null {
  if (route.length < 2) return null;
  const idx = Math.min(lookahead, route.length - 1);
  return bearingBetween(driver, route[idx]);
}

/** Trim polyline to show only the segment ahead of the driver (monotonic index). */
export function trimRouteAhead(
  route: { latitude: number; longitude: number }[],
  driver: { latitude: number; longitude: number },
  lastTrimIdxRef: { current: number },
): { latitude: number; longitude: number }[] {
  if (route.length < 2) return route;

  const dLat = driver.latitude;
  const dLng = driver.longitude;
  const startSearch = lastTrimIdxRef.current;
  let closestIdx = startSearch;
  let closestDist = Infinity;

  const searchStart = Math.max(0, startSearch - 2);
  for (let i = searchStart; i < route.length; i++) {
    const dx = route[i].latitude - dLat;
    const dy = route[i].longitude - dLng;
    const dist = dx * dx + dy * dy;
    if (dist < closestDist) {
      closestDist = dist;
      closestIdx = i;
    }
  }

  if (closestIdx >= startSearch - 2) {
    lastTrimIdxRef.current = closestIdx;
  }

  const ahead = route.slice(lastTrimIdxRef.current);
  return [{ latitude: dLat, longitude: dLng }, ...ahead];
}

export async function getCurrentLocation(): Promise<LocationUpdate | null> {
  try {
    const hasPermission = await requestLocationPermission();
    if (!hasPermission) return null;

    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.BestForNavigation,
    });

    let heading: number | null = null;
    const gpsHeading = loc.coords.heading;
    const speed = loc.coords.speed ?? 0;
    if (gpsHeading != null && gpsHeading >= 0 && speed > 0.5) {
      heading = normalizeHeading(gpsHeading);
    } else {
      try {
        const h = await Location.getHeadingAsync();
        heading = readCompassHeading(h);
      } catch {
        // ignore
      }
    }

    return {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      heading,
    };
  } catch {
    return null;
  }
}

export async function getAddressFromCoords(latitude: number, longitude: number): Promise<string | null> {
  return reverseGeocode(latitude, longitude);
}

export async function watchLocation(
  callback: (update: LocationUpdate) => void,
): Promise<Location.LocationSubscription | null> {
  try {
    const hasPermission = await requestLocationPermission();
    if (!hasPermission) return null;

    let compassHeading: number | null = null;
    /** GPS course heading — reliable on Android when moving. */
    let gpsHeading = -1;
    let currentSpeed = 0;
    let lastPos: { latitude: number; longitude: number } | null = null;
    let lastEmittedHeading: number | null = null;
    let lastEmitAt = 0;

    try {
      const h = await Location.getHeadingAsync();
      const primed = readCompassHeading(h);
      if (primed != null) compassHeading = primed;
    } catch {
      // magnetometer may need a moment on cold start
    }

    const resolveHeading = (): number | null => {
      // Android: GPS course only while actually moving; compass when stopped/slow.
      if (Platform.OS === 'android') {
        if (currentSpeed > 0.5 && gpsHeading >= 0) return gpsHeading;
        if (compassHeading != null) return compassHeading;
        if (gpsHeading >= 0) return gpsHeading;
        return null;
      }
      if (compassHeading != null) return compassHeading;
      if (gpsHeading >= 0) return gpsHeading;
      return null;
    };

    const emit = (
      latitude: number,
      longitude: number,
      heading: number | null,
      opts?: { force?: boolean; headingOnly?: boolean },
    ) => {
      const now = Date.now();
      const headingChanged =
        heading != null &&
        (lastEmittedHeading == null || headingDelta(heading, lastEmittedHeading) >= 2);

      if (!opts?.force) {
        if (opts?.headingOnly) {
          if (!headingChanged) return;
          if (now - lastEmitAt < 80) return;
        } else if (now - lastEmitAt < 450) {
          return;
        }
      }

      lastEmitAt = now;
      if (heading != null) lastEmittedHeading = heading;
      callback({ latitude, longitude, heading });
    };

    let headingSub: Location.LocationSubscription | null = null;
    try {
      headingSub = await Location.watchHeadingAsync((h) => {
        const next = readCompassHeading(h);
        if (next != null) compassHeading = next;

        if (!lastPos) return;
        emit(lastPos.latitude, lastPos.longitude, resolveHeading(), { headingOnly: true });
      });
    } catch {
      // compass unavailable on this device
    }

    const posSub = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 1000,
        distanceInterval: 1,
      },
      (loc) => {
        const latitude = loc.coords.latitude;
        const longitude = loc.coords.longitude;
        const speed = loc.coords.speed ?? 0;
        currentSpeed = speed;
        const current = { latitude, longitude };

        const h = loc.coords.heading;
        if (h != null && h >= 0 && speed > 0.5) {
          gpsHeading = normalizeHeading(h);
        } else if (speed <= 0.5 && Platform.OS === 'android') {
          // Allow compass to take over when the tricycle stops.
          gpsHeading = -1;
        }

        let heading = resolveHeading();
        if (heading == null && lastPos) {
          const moved = distanceInMeters(lastPos, current);
          if (moved > 2) {
            heading = bearingBetween(lastPos, current);
          }
        }

        lastPos = current;
        emit(latitude, longitude, heading);
      },
    );

    return {
      remove: () => {
        posSub.remove();
        headingSub?.remove();
      },
    };
  } catch {
    return null;
  }
}

/** Haversine distance in meters between two coordinates. */
export function distanceInMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const R = 6371000;
  const φ1 = (a.latitude * Math.PI) / 180;
  const φ2 = (b.latitude * Math.PI) / 180;
  const Δφ = ((b.latitude - a.latitude) * Math.PI) / 180;
  const Δλ = ((b.longitude - a.longitude) * Math.PI) / 180;
  const x =
    Math.sin(Δφ / 2) ** 2 +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export function formatDistanceMeters(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m away`;
  return `${(meters / 1000).toFixed(1)} km away`;
}
