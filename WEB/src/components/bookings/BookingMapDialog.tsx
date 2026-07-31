import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Dialog from '@/components/ui/Dialog';
import type { Booking } from '@/types/booking';
import { formatCurrency } from '@/utils/helpers';
import { getRoutePositions } from '@/utils/polyline';

function FitBounds({ positions }: { positions: L.LatLngExpression[] }) {
  const map = useMap();

  useEffect(() => {
    // Invalidate size immediately so Leaflet calculates bounds using actual container width/height
    map.invalidateSize();
    if (positions.length === 0) return;
    if (positions.length === 1) {
      map.setView(positions[0], 15);
      return;
    }
    map.fitBounds(L.latLngBounds(positions), { padding: [48, 48] });
  }, [map, positions]);

  return null;
}

const pickupIcon = L.divIcon({
  className: '',
  html: '<div style="width:14px;height:14px;background:#0C73ED;border:3px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.3)"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

const dropoffIcon = L.divIcon({
  className: '',
  html: '<div style="width:14px;height:14px;background:#ef4444;border:3px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.3)"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

export function bookingHasMapCoords(booking: Booking) {
  return (
    booking.pickup_latitude != null &&
    booking.pickup_longitude != null &&
    booking.dropoff_latitude != null &&
    booking.dropoff_longitude != null
  );
}

interface BookingMapDialogProps {
  booking: Booking | null;
  onClose: () => void;
}

export default function BookingMapDialog({ booking, onClose }: BookingMapDialogProps) {
  const [mapMounted, setMapMounted] = useState(false);

  useEffect(() => {
    if (booking) {
      // Delay mounting map container to allow modal display transitions to complete
      const timer = setTimeout(() => {
        setMapMounted(true);
      }, 150);
      return () => clearTimeout(timer);
    } else {
      setMapMounted(false);
    }
  }, [booking]);

  const pickup = useMemo(() => {
    if (!booking?.pickup_latitude || !booking?.pickup_longitude) return null;
    return {
      lat: Number(booking.pickup_latitude),
      lng: Number(booking.pickup_longitude),
    };
  }, [booking]);

  const dropoff = useMemo(() => {
    if (!booking?.dropoff_latitude || !booking?.dropoff_longitude) return null;
    return {
      lat: Number(booking.dropoff_latitude),
      lng: Number(booking.dropoff_longitude),
    };
  }, [booking]);

  const positions = useMemo(() => {
    const pts: L.LatLngExpression[] = [];
    if (pickup) pts.push([pickup.lat, pickup.lng]);
    if (dropoff) pts.push([dropoff.lat, dropoff.lng]);
    return pts;
  }, [pickup, dropoff]);

  const [routeLine, setRouteLine] = useState<[number, number][]>([]);
  const [, setRouteLoading] = useState(false);

  useEffect(() => {
    if (!booking) {
      setRouteLine([]);
      return;
    }

    let hasStoredRoute = false;
    if (booking.route_polyline?.trim()) {
      const decoded = getRoutePositions(booking.route_polyline, pickup, dropoff);
      if (decoded.length > 2 || (decoded.length > 1 && booking.route_polyline)) {
        setRouteLine(decoded);
        hasStoredRoute = true;
      }
    }

    if (hasStoredRoute) return;

    if (pickup && dropoff) {
      setRouteLoading(true);
      const url = `https://router.project-osrm.org/route/v1/driving/${pickup.lng},${pickup.lat};${dropoff.lng},${dropoff.lat}?overview=full&geometries=geojson`;
      
      let active = true;
      fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error('OSRM response error');
          return res.json();
        })
        .then((data) => {
          if (active) {
            if (data.code === 'Ok' && data.routes?.[0]?.geometry?.coordinates) {
              const coords = data.routes[0].geometry.coordinates.map(
                (c: [number, number]) => [c[1], c[0]] as [number, number]
              );
              setRouteLine(coords);
            } else {
              setRouteLine(getRoutePositions(booking.route_polyline, pickup, dropoff));
            }
          }
        })
        .catch((err) => {
          console.error('Error fetching route from OSRM:', err);
          if (active) {
            setRouteLine(getRoutePositions(booking.route_polyline, pickup, dropoff));
          }
        })
        .finally(() => {
          if (active) {
            setRouteLoading(false);
          }
        });

      return () => {
        active = false;
      };
    } else {
      setRouteLine(getRoutePositions(booking.route_polyline, pickup, dropoff));
    }
  }, [booking, pickup, dropoff]);

  const fitPositions = useMemo(() => {
    if (routeLine.length > 1) return routeLine as L.LatLngExpression[];
    return positions;
  }, [routeLine, positions]);

  const center = pickup ?? dropoff ?? { lat: 17.56, lng: 120.79 };
  const hasRoute = routeLine.length > 1;

  return (
    <Dialog
      isOpen={!!booking}
      title="Booking route"
      icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"/></svg>}
      onClose={onClose}
      className="max-w-3xl"
    >
      {booking && (
        <div className="space-y-4">
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-xl bg-blue-50 px-3 py-2 ring-1 ring-blue-100">
              <p className="text-xs font-semibold uppercase text-blue-700">Pickup</p>
              <p className="mt-1 text-slate-700">{booking.pickup_address}</p>
            </div>
            <div className="rounded-xl bg-red-50 px-3 py-2 ring-1 ring-red-100">
              <p className="text-xs font-semibold uppercase text-red-700">Dropoff</p>
              <p className="mt-1 text-slate-700">{booking.dropoff_address}</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
              <p className="text-xs font-semibold uppercase text-slate-600">Fare</p>
              <p className="mt-1 text-lg font-bold text-[#0d2344]">{formatCurrency(booking.fare)}</p>
              {booking.fare_is_estimated && booking.fare != null && (
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                  Estimated
                </p>
              )}
              {booking.status === 'completed' && booking.fare != null && !booking.fare_is_estimated && (
                <p className="text-[10px] font-medium uppercase tracking-wide text-blue-600">
                  Transaction fare
                </p>
              )}
            </div>
          </div>

          <div className="h-[min(55vh,420px)] overflow-hidden rounded-xl ring-1 ring-slate-200">
            {mapMounted ? (
              <MapContainer
                center={[center.lat, center.lng]}
                zoom={13}
                className="h-full w-full"
                scrollWheelZoom
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <FitBounds positions={fitPositions} />
                {pickup && (
                  <Marker position={[pickup.lat, pickup.lng]} icon={pickupIcon}>
                    <Popup>Pickup</Popup>
                  </Marker>
                )}
                {dropoff && (
                  <Marker position={[dropoff.lat, dropoff.lng]} icon={dropoffIcon}>
                    <Popup>Dropoff</Popup>
                  </Marker>
                )}
                {hasRoute && (
                  <Polyline positions={routeLine} color="#0C73ED" weight={5} opacity={0.9} />
                )}
              </MapContainer>
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-slate-50 text-sm text-slate-500">
                <svg className="mr-2 h-5 w-5 animate-spin text-blue-500" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Initializing map view...
              </div>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
