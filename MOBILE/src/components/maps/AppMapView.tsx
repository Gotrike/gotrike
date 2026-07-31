import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, type Camera, type Region } from 'react-native-maps';
import MapNavigationArrow from './MapNavigationArrow';
import MapTricycleMarker from './MapTricycleMarker';
import { bearingBetween, distanceInMeters, headingDelta } from '../../utils/location';

export type MapMarkerVariant = 'pin' | 'navigation' | 'tricycle';

export interface MarkerData {
  id: string;
  latitude: number;
  longitude: number;
  title?: string;
  pinColor?: string;
  pinBackgroundColor?: string;
  pinBorderColor?: string;
  rotation?: number;
  variant?: MapMarkerVariant;
}

export type MapCameraMode = 'overview' | 'navigation';

interface AppMapViewProps {
  markers?: MarkerData[];
  /** Updates position only — does not refit the map. */
  liveMarker?: MarkerData | null;
  routeCoordinates?: { latitude: number; longitude: number }[];
  initialRegion?: Region;
  showsUserLocation?: boolean;
  cameraMode?: MapCameraMode;
  followCoordinate?: { latitude: number; longitude: number } | null;
  /** Smoothed device heading in degrees (0 = north). Rotates navigation camera. */
  followHeading?: number | null;
  navigationTarget?: { latitude: number; longitude: number } | null;
  /** Smooth realtime camera follow during navigation. */
  followOnLocationUpdates?: boolean;
  edgePadding?: { top: number; right: number; bottom: number; left: number };
  routeColor?: string;
  onPress?: (lat: number, lon: number) => void;
  /** Disable pan/zoom — use for small embedded map previews. */
  mapInteractive?: boolean;
  /** Auto-fit markers/route on load. Disable when using a fixed initialRegion. */
  autoFitOverview?: boolean;
  /** Map fills the screen behind floating overlays (driver navigation). */
  fillScreen?: boolean;
}

export interface AppMapViewHandle {
  recenter: () => void;
}

const DEFAULT_REGION: Region = {
  latitude: 17.56,
  longitude: 120.79,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

const DEFAULT_PADDING = { top: 60, right: 48, bottom: 60, left: 48 };
const CAMERA_THROTTLE_MS = 450;
const CAMERA_ANIM_MS = 350;
const MIN_MOVE_M = 2;
const MIN_HEADING_DEG = 2;

/** Reduce polyline point count — long routes are expensive to draw every frame. */
function simplifyRouteForMap(
  coords: { latitude: number; longitude: number }[],
  maxPoints = 72,
): { latitude: number; longitude: number }[] {
  if (coords.length <= maxPoints) return coords;
  const step = Math.ceil(coords.length / maxPoints);
  const out: { latitude: number; longitude: number }[] = [];
  for (let i = 0; i < coords.length; i += step) {
    out.push(coords[i]);
  }
  const last = coords[coords.length - 1];
  const tail = out[out.length - 1];
  if (!tail || tail.latitude !== last.latitude || tail.longitude !== last.longitude) {
    out.push(last);
  }
  return out;
}

function useLiveMarkerTracking(marker: MarkerData | null): boolean {
  const [tracks, setTracks] = useState(true);

  const key = marker
    ? `${marker.id}:${marker.latitude.toFixed(6)},${marker.longitude.toFixed(6)}:${marker.rotation ?? 0}`
    : '';

  useEffect(() => {
    if (!key) {
      setTracks(false);
      return;
    }
    setTracks(true);
    const timer = setTimeout(() => setTracks(false), 800);
    return () => clearTimeout(timer);
  }, [key]);

  return tracks;
}

function toNumber(value: unknown): number {
  return typeof value === 'number' ? value : Number(value);
}

function isValidCoord(lat: unknown, lon: unknown): boolean {
  const latitude = toNumber(lat);
  const longitude = toNumber(lon);
  return Number.isFinite(latitude) && Number.isFinite(longitude);
}

function toLatLng(lat: unknown, lon: unknown) {
  return { latitude: toNumber(lat), longitude: toNumber(lon) };
}

function sanitizeCoords(
  coords: { latitude: number; longitude: number }[] | undefined,
): { latitude: number; longitude: number }[] {
  if (!coords?.length) return [];
  return coords
    .filter((c) => isValidCoord(c.latitude, c.longitude))
    .map((c) => toLatLng(c.latitude, c.longitude));
}

function overviewFitPoints(
  markers: MarkerData[],
  route: { latitude: number; longitude: number }[],
): { latitude: number; longitude: number }[] {
  const markerCoords = markers.map((m) => ({ latitude: m.latitude, longitude: m.longitude }));
  if (route.length >= 2) {
    const mid = route[Math.floor(route.length / 2)];
    return [...markerCoords, route[0], mid, route[route.length - 1]];
  }
  return markerCoords;
}

function resolveHeading(
  followHeading: number | null | undefined,
  center: { latitude: number; longitude: number },
  navigationTarget?: { latitude: number; longitude: number } | null,
): number {
  if (followHeading != null && Number.isFinite(followHeading)) {
    return followHeading;
  }
  if (navigationTarget && isValidCoord(navigationTarget.latitude, navigationTarget.longitude)) {
    return bearingBetween(center, toLatLng(navigationTarget.latitude, navigationTarget.longitude));
  }
  return 0;
}

/** EcoExpress-style 3D navigation camera — same on iOS and Android. */
function buildNavigationCamera(
  center: { latitude: number; longitude: number },
  heading: number,
) {
  return {
    center,
    heading,
    pitch: 67,
    zoom: 20,
  };
}

function animateNavigationCamera(
  map: MapView,
  center: { latitude: number; longitude: number },
  heading: number,
  duration: number,
) {
  map.animateCamera(buildNavigationCamera(center, heading), { duration });

  if (duration >= 600) {
    setTimeout(() => {
      map.animateCamera(buildNavigationCamera(center, heading), { duration: 400 });
    }, 450);
  }
}

const AppMapView = forwardRef<AppMapViewHandle, AppMapViewProps>(function AppMapView(
  {
    markers,
    liveMarker,
    routeCoordinates,
    initialRegion,
    showsUserLocation,
    cameraMode = 'overview',
    followCoordinate,
    followHeading,
    navigationTarget,
    followOnLocationUpdates = false,
    edgePadding,
    routeColor = '#0C73ED',
    onPress,
    mapInteractive = true,
    autoFitOverview = true,
    fillScreen = false,
  },
  ref,
) {
  const mapRef = useRef<MapView>(null);
  const prevCameraModeRef = useRef<MapCameraMode>(cameraMode);
  const lastOverviewFitKeyRef = useRef('');
  const navCameraInitializedRef = useRef(false);
  const initialNavCameraSetRef = useRef(false);
  const lastNavCameraAtRef = useRef(0);
  const lastNavCenterRef = useRef<{ latitude: number; longitude: number } | null>(null);
  const lastNavHeadingRef = useRef<number | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [isFollowing, setIsFollowing] = useState(true);
  const [androidNavCamera, setAndroidNavCamera] = useState<Camera | undefined>(undefined);
  const androidPitchLockedRef = useRef(false);
  const padding = edgePadding ?? DEFAULT_PADDING;

  const followLat =
    followCoordinate && isValidCoord(followCoordinate.latitude, followCoordinate.longitude)
      ? toNumber(followCoordinate.latitude)
      : null;
  const followLon =
    followCoordinate && isValidCoord(followCoordinate.latitude, followCoordinate.longitude)
      ? toNumber(followCoordinate.longitude)
      : null;

  const safeMarkers = useMemo(
    () =>
      (markers ?? [])
        .filter((m) => isValidCoord(m.latitude, m.longitude))
        .map((m) => ({
          ...m,
          latitude: toNumber(m.latitude),
          longitude: toNumber(m.longitude),
        })),
    [markers],
  );

  const safeLiveMarker = useMemo(() => {
    if (!liveMarker || !isValidCoord(liveMarker.latitude, liveMarker.longitude)) return null;
    return {
      ...liveMarker,
      latitude: toNumber(liveMarker.latitude),
      longitude: toNumber(liveMarker.longitude),
      rotation: liveMarker.rotation,
    };
  }, [liveMarker?.id, liveMarker?.latitude, liveMarker?.longitude, liveMarker?.rotation, liveMarker?.variant]);

  const isNavigation = cameraMode === 'navigation';

  const safeRoute = useMemo(() => {
    const coords = sanitizeCoords(routeCoordinates);
    return isNavigation ? simplifyRouteForMap(coords) : coords;
  }, [routeCoordinates, isNavigation]);

  const liveMarkerTracks = useLiveMarkerTracking(safeLiveMarker);

  useEffect(() => {
    if (isNavigation && followOnLocationUpdates) {
      setIsFollowing(true);
    }
    if (!isNavigation) {
      initialNavCameraSetRef.current = false;
      navCameraInitializedRef.current = false;
      androidPitchLockedRef.current = false;
      setAndroidNavCamera(undefined);
    }
  }, [isNavigation, followOnLocationUpdates]);

  const overviewFitKey = useMemo(() => {
    const m = safeMarkers.map((mk) => `${mk.id}:${mk.latitude.toFixed(5)},${mk.longitude.toFixed(5)}`).join('|');
    const r =
      safeRoute.length > 0
        ? `${safeRoute.length}:${safeRoute[0].latitude.toFixed(5)},${safeRoute[safeRoute.length - 1].latitude.toFixed(5)}`
        : '0';
    return `${cameraMode}::${m}::${r}`;
  }, [safeMarkers, safeRoute, cameraMode]);

  const fitOverview = useCallback(() => {
    if (!mapRef.current || safeMarkers.length < 1) return;

    const coords = overviewFitPoints(safeMarkers, safeRoute);
    if (coords.length < 2) return;

    if (lastOverviewFitKeyRef.current === overviewFitKey) return;
    lastOverviewFitKeyRef.current = overviewFitKey;

    mapRef.current.fitToCoordinates(coords, {
      edgePadding: padding,
      animated: true,
    });
  }, [safeMarkers, safeRoute, overviewFitKey, padding]);

  useEffect(() => {
    if (!autoFitOverview || !mapReady || isNavigation) return;

    navCameraInitializedRef.current = false;
    const timer = setTimeout(fitOverview, 150);
    return () => clearTimeout(timer);
  }, [mapReady, isNavigation, fitOverview, overviewFitKey, autoFitOverview]);

  const applyNavCameraUpdate = useCallback(
    (
      center: { latitude: number; longitude: number },
      heading: number,
      opts?: { initial?: boolean },
    ) => {
      const cam = buildNavigationCamera(center, heading);

      if (Platform.OS === 'android') {
        if (opts?.initial || !androidPitchLockedRef.current) {
          setAndroidNavCamera(cam);
          androidPitchLockedRef.current = true;
          if (mapRef.current) {
            mapRef.current.animateCamera(cam, { duration: 0 });
            setTimeout(() => mapRef.current?.animateCamera(cam, { duration: 400 }), 350);
          }
        } else {
          mapRef.current?.animateCamera(cam, { duration: CAMERA_ANIM_MS });
        }
        return;
      }

      if (!mapRef.current) return;
      if (opts?.initial) {
        animateNavigationCamera(mapRef.current, center, heading, 800);
      } else {
        mapRef.current.animateCamera(cam, { duration: CAMERA_ANIM_MS });
      }
    },
    [],
  );

  /* Initial 3D camera on first location fix. */
  useEffect(() => {
    if (!mapReady || !isNavigation || initialNavCameraSetRef.current) return;
    if (followLat == null || followLon == null) return;

    initialNavCameraSetRef.current = true;
    const center = { latitude: followLat, longitude: followLon };
    const heading = resolveHeading(followHeading, center, navigationTarget);

    const timer = setTimeout(() => {
      applyNavCameraUpdate(center, heading, { initial: true });
      navCameraInitializedRef.current = true;
      lastNavCenterRef.current = center;
      lastNavHeadingRef.current = heading;
      lastNavCameraAtRef.current = Date.now();
    }, Platform.OS === 'android' ? 200 : 600);

    return () => clearTimeout(timer);
  }, [mapReady, isNavigation, followLat, followLon, followHeading, navigationTarget, applyNavCameraUpdate]);

  /* Throttled follow camera while navigating. */
  useEffect(() => {
    if (!isFollowing || !mapReady || !isNavigation) return;
    if (followLat == null || followLon == null) return;
    if (Platform.OS !== 'android' && !mapRef.current) return;

    const now = Date.now();
    if (now - lastNavCameraAtRef.current < CAMERA_THROTTLE_MS) return;

    const center = { latitude: followLat, longitude: followLon };
    const heading = resolveHeading(followHeading, center, navigationTarget);

    const positionMoved =
      !lastNavCenterRef.current || distanceInMeters(lastNavCenterRef.current, center) > MIN_MOVE_M;
    const headingChanged =
      lastNavHeadingRef.current == null ||
      headingDelta(heading, lastNavHeadingRef.current) >= MIN_HEADING_DEG;

    const justEnteredNav =
      prevCameraModeRef.current === 'overview' && cameraMode === 'navigation';
    prevCameraModeRef.current = cameraMode;

    if (!followOnLocationUpdates && !justEnteredNav && navCameraInitializedRef.current) {
      return;
    }

    if (navCameraInitializedRef.current && !justEnteredNav && !positionMoved && !headingChanged) {
      return;
    }

    lastNavCameraAtRef.current = now;
    applyNavCameraUpdate(center, heading, { initial: justEnteredNav || !navCameraInitializedRef.current });

    navCameraInitializedRef.current = true;
    lastNavCenterRef.current = center;
    lastNavHeadingRef.current = heading;
    if (justEnteredNav) lastOverviewFitKeyRef.current = '';
  }, [
    mapReady,
    cameraMode,
    isNavigation,
    isFollowing,
    followLat,
    followLon,
    followHeading,
    navigationTarget,
    followOnLocationUpdates,
    applyNavCameraUpdate,
  ]);

  const initialRegionRef = useRef<Region | undefined>(undefined);

  if (
    initialRegion &&
    initialRegionRef.current &&
    (initialRegion.latitude !== initialRegionRef.current.latitude ||
      initialRegion.longitude !== initialRegionRef.current.longitude)
  ) {
    initialRegionRef.current = undefined;
  }

  const computedInitialRegion = useMemo((): Region | undefined => {
    if (initialRegionRef.current) {
      return initialRegionRef.current;
    }

    let resolved: Region | undefined;
    if (initialRegion) {
      const latitude = toNumber(initialRegion.latitude);
      const longitude = toNumber(initialRegion.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined;
      resolved = {
        latitude,
        longitude,
        latitudeDelta: Number.isFinite(toNumber(initialRegion.latitudeDelta))
          ? toNumber(initialRegion.latitudeDelta)
          : 0.05,
        longitudeDelta: Number.isFinite(toNumber(initialRegion.longitudeDelta))
          ? toNumber(initialRegion.longitudeDelta)
          : 0.05,
      };
    } else if (safeMarkers.length > 0) {
      if (safeMarkers.length === 1) {
        resolved = {
          latitude: safeMarkers[0].latitude,
          longitude: safeMarkers[0].longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        };
      } else {
        const lats = safeMarkers.map((m) => m.latitude);
        const lons = safeMarkers.map((m) => m.longitude);
        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        const minLon = Math.min(...lons);
        const maxLon = Math.max(...lons);

        resolved = {
          latitude: (minLat + maxLat) / 2,
          longitude: (minLon + maxLon) / 2,
          latitudeDelta: Math.max((maxLat - minLat) * 1.6, 0.015),
          longitudeDelta: Math.max((maxLon - minLon) * 1.6, 0.015),
        };
      }
    }

    if (resolved) {
      initialRegionRef.current = resolved;
    }
    return resolved;
  }, [initialRegion, safeMarkers]);

  const navigationInitialRegion = useMemo((): Region | undefined => {
    if (!isNavigation) return undefined;
    if (followCoordinate && isValidCoord(followCoordinate.latitude, followCoordinate.longitude)) {
      return {
        latitude: toNumber(followCoordinate.latitude),
        longitude: toNumber(followCoordinate.longitude),
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }
    if (safeMarkers.length > 0) {
      return {
        latitude: safeMarkers[0].latitude,
        longitude: safeMarkers[0].longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }
    return undefined;
  }, [isNavigation, followCoordinate, safeMarkers]);

  const recenter = useCallback(() => {
    if (!mapRef.current || !mapReady) return;

    setIsFollowing(true);

    if (
      isNavigation &&
      followCoordinate &&
      isValidCoord(followCoordinate.latitude, followCoordinate.longitude)
    ) {
      const center = toLatLng(followCoordinate.latitude, followCoordinate.longitude);
      const heading = resolveHeading(followHeading, center, navigationTarget);
      applyNavCameraUpdate(center, heading, { initial: true });
      navCameraInitializedRef.current = true;
      lastNavCameraAtRef.current = Date.now();
      lastNavCenterRef.current = center;
      lastNavHeadingRef.current = heading;
      return;
    }

    let coords = overviewFitPoints(safeMarkers, safeRoute);
    if (safeLiveMarker) {
      coords = [
        ...coords,
        { latitude: safeLiveMarker.latitude, longitude: safeLiveMarker.longitude },
      ];
    }
    if (coords.length === 0) return;

    if (coords.length === 1) {
      mapRef.current.animateToRegion(
        {
          latitude: coords[0].latitude,
          longitude: coords[0].longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        },
        400,
      );
      return;
    }

    mapRef.current.fitToCoordinates(coords, {
      edgePadding: padding,
      animated: true,
    });
  }, [
    mapReady,
    isNavigation,
    followCoordinate,
    followHeading,
    navigationTarget,
    safeMarkers,
    safeRoute,
    safeLiveMarker,
    padding,
    applyNavCameraUpdate,
  ]);

  useImperativeHandle(ref, () => ({ recenter }), [recenter]);

  // Only meaningful in navigation follow mode. Guard so repeated drag events
  // (which fire every frame) don't spam setState / re-render the map.
  const handlePanDrag = useCallback(() => {
    setIsFollowing((prev) => (prev ? false : prev));
  }, []);

  return (
    <View style={fillScreen ? styles.fillScreen : styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        provider={PROVIDER_GOOGLE}
        initialRegion={
          Platform.OS === 'android' && isNavigation
            ? undefined
            : isNavigation
              ? (navigationInitialRegion ?? computedInitialRegion ?? DEFAULT_REGION)
              : (computedInitialRegion ?? DEFAULT_REGION)
        }
        camera={Platform.OS === 'android' && isNavigation ? androidNavCamera : undefined}
        mapPadding={isNavigation && Platform.OS === 'ios' ? padding : undefined}
        showsUserLocation={showsUserLocation}
        showsMyLocationButton={false}
        showsCompass={false}
        scrollEnabled={mapInteractive}
        zoomEnabled={mapInteractive}
        pitchEnabled={isNavigation}
        rotateEnabled={isNavigation}
        moveOnMarkerPress={false}
        toolbarEnabled={false}
        cacheEnabled={!mapInteractive}
        onMapReady={() => setMapReady(true)}
        onPanDrag={isNavigation ? handlePanDrag : undefined}
        onPress={(event) => {
          if (!onPress) return;
          const { latitude, longitude } = event.nativeEvent.coordinate;
          onPress(latitude, longitude);
        }}
      >
        {safeMarkers.map((marker) => (
          <Marker
            key={marker.id}
            identifier={marker.id}
            tracksViewChanges={false}
            coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
            title={marker.title ?? marker.id}
            pinColor={marker.pinColor}
          />
        ))}

        {safeLiveMarker &&
          (safeLiveMarker.variant === 'navigation' ? (
            <Marker
              key={safeLiveMarker.id}
              identifier={safeLiveMarker.id}
              tracksViewChanges={liveMarkerTracks}
              coordinate={{
                latitude: safeLiveMarker.latitude,
                longitude: safeLiveMarker.longitude,
              }}
              title={safeLiveMarker.title ?? safeLiveMarker.id}
              rotation={safeLiveMarker.rotation ?? 0}
              flat
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <MapNavigationArrow color={safeLiveMarker.pinColor ?? '#4285F4'} />
            </Marker>
          ) : safeLiveMarker.variant === 'tricycle' ? (
            <Marker
              key={safeLiveMarker.id}
              identifier={safeLiveMarker.id}
              tracksViewChanges={liveMarkerTracks}
              coordinate={{
                latitude: safeLiveMarker.latitude,
                longitude: safeLiveMarker.longitude,
              }}
              title={safeLiveMarker.title ?? safeLiveMarker.id}
              rotation={liveMarker?.rotation ?? 0}
              flat
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <MapTricycleMarker
                color={safeLiveMarker.pinColor ?? '#0C73ED'}
                backgroundColor={safeLiveMarker.pinBackgroundColor ?? '#ffffff'}
                borderColor={safeLiveMarker.pinBorderColor ?? '#e5e7eb'}
              />
            </Marker>
          ) : (
            <Marker
              key={safeLiveMarker.id}
              identifier={safeLiveMarker.id}
              tracksViewChanges={liveMarkerTracks}
              coordinate={{
                latitude: safeLiveMarker.latitude,
                longitude: safeLiveMarker.longitude,
              }}
              title={safeLiveMarker.title ?? safeLiveMarker.id}
              pinColor={safeLiveMarker.pinColor}
              rotation={liveMarker?.rotation ?? 0}
              flat={liveMarker?.rotation != null}
              anchor={{ x: 0.5, y: 0.5 }}
            />
          ))}

        {safeRoute.length > 1 && (
          <Polyline
            coordinates={safeRoute}
            strokeColor={routeColor}
            strokeWidth={isNavigation ? 6 : 4}
            lineJoin="round"
            lineCap="round"
            geodesic
          />
        )}
      </MapView>
    </View>
  );
});

export default React.memo(AppMapView);

const styles = StyleSheet.create({
  container: { flex: 1 },
  fillScreen: { ...StyleSheet.absoluteFillObject },
});
