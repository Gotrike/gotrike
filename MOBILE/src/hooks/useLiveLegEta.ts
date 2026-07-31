import { useCallback, useEffect, useRef, useState } from 'react';
import { getRoute } from '../services/routing';
import { distanceInMeters } from '../utils/location';

const REFRESH_MS = 30_000;
const REFRESH_MS_NEAR = 15_000;
const NEAR_DESTINATION_M = 500;
const MIN_MOVE_M = 150;
const MIN_DEBOUNCE_MS = 10_000;

interface LatLng {
  latitude: number;
  longitude: number;
}

export function useLiveLegEta(
  from: LatLng | null | undefined,
  to: LatLng | null | undefined,
  enabled: boolean,
  legKey: string,
  distanceToDestinationM?: number | null,
) {
  const [durationSec, setDurationSec] = useState<number | null>(null);
  const lastFetchRef = useRef<{ at: number; lat: number; lon: number } | null>(null);
  const legKeyRef = useRef('');

  const fetchDuration = useCallback(async () => {
    if (!enabled || !from || !to) return;

    const fromLat = Number(from.latitude);
    const fromLon = Number(from.longitude);
    const toLat = Number(to.latitude);
    const toLon = Number(to.longitude);
    if (![fromLat, fromLon, toLat, toLon].every(Number.isFinite)) return;

    const result = await getRoute(fromLat, fromLon, toLat, toLon);
    if (result?.duration != null) {
      setDurationSec(result.duration);
      lastFetchRef.current = { at: Date.now(), lat: fromLat, lon: fromLon };
    }
  }, [enabled, from?.latitude, from?.longitude, to?.latitude, to?.longitude]);

  useEffect(() => {
    if (legKey !== legKeyRef.current) {
      legKeyRef.current = legKey;
      lastFetchRef.current = null;
      setDurationSec(null);
    }
  }, [legKey]);

  useEffect(() => {
    if (enabled && from && to) {
      fetchDuration();
    }
  }, [legKey, enabled, fetchDuration]);

  useEffect(() => {
    if (!enabled || !from || !to) return;

    const intervalMs =
      distanceToDestinationM != null && distanceToDestinationM <= NEAR_DESTINATION_M
        ? REFRESH_MS_NEAR
        : REFRESH_MS;

    const id = setInterval(fetchDuration, intervalMs);
    return () => clearInterval(id);
  }, [enabled, from, to, distanceToDestinationM, fetchDuration]);

  useEffect(() => {
    if (!enabled || !from) return;

    const last = lastFetchRef.current;
    if (!last) return;

    const now = Date.now();
    if (now - last.at < MIN_DEBOUNCE_MS) return;

    const moved = distanceInMeters(from, { latitude: last.lat, longitude: last.lon });
    if (moved >= MIN_MOVE_M) {
      fetchDuration();
    }
  }, [enabled, from?.latitude, from?.longitude, fetchDuration]);

  return durationSec;
}
