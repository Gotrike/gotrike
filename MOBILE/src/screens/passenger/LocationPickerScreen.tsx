import React, { useState, useRef, useCallback, useMemo } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, FlatList } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import AppMapView, { type AppMapViewHandle } from '../../components/maps/AppMapView';
import { searchByQuery } from '../../services/nominatim';
import { getCurrentLocation, getAddressFromCoords } from '../../utils/location';

interface LocationResult {
  address: string;
  latitude: number;
  longitude: number;
}

interface LocationPickerScreenProps {
  onBack: () => void;
  onSave: (location: LocationResult) => void;
}

export default function LocationPickerScreen({ onBack, onSave }: LocationPickerScreenProps) {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ lat: number; lon: number; displayName: string }[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [searching, setSearching] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selectedLat, setSelectedLat] = useState<number | null>(null);
  const [selectedLon, setSelectedLon] = useState<number | null>(null);
  const [selectedAddress, setSelectedAddress] = useState<string>('');
  const [loadingLoc, setLoadingLoc] = useState(false);
  const mapRef = useRef<AppMapViewHandle>(null);
  const latestCoordsRef = useRef<{ lat: number; lon: number } | null>(null);

  const [initialRegion, setInitialRegion] = useState<{
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  } | null>(null);

  // Init map with user location (no address lookup — avoids rate-limit block on first search)
  React.useEffect(() => {
    (async () => {
      const loc = await getCurrentLocation();
      if (loc) {
        setInitialRegion({
          latitude: loc.latitude,
          longitude: loc.longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        });
        setSelectedLat(loc.latitude);
        setSelectedLon(loc.longitude);
        setSelectedAddress(`${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}`);
      } else {
        setInitialRegion({
          latitude: 17.56,
          longitude: 120.79,
          latitudeDelta: 0.1,
          longitudeDelta: 0.1,
        });
      }
    })();
  }, []);

  const handleSearch = (text: string) => {
    setQuery(text);
    if (timer.current) clearTimeout(timer.current);
    if (text.trim().length < 2) {
      setShowResults(false);
      return;
    }
    setSearching(true);
    timer.current = setTimeout(async () => {
      const data = await searchByQuery(text);
      setResults(data);
      setShowResults(data.length > 0);
      setSearching(false);
    }, 200);
  };

  const handleClearSearch = () => {
    setQuery('');
    setShowResults(false);
    setResults([]);
    if (timer.current) clearTimeout(timer.current);
  };

  const selectResult = (r: { lat: number; lon: number; displayName: string }) => {
    latestCoordsRef.current = { lat: r.lat, lon: r.lon };
    setQuery(r.displayName);
    setSelectedAddress(r.displayName);
    setSelectedLat(r.lat);
    setSelectedLon(r.lon);
    setShowResults(false);
    // Move the map to the chosen result (initialRegion is ignored after mount).
    requestAnimationFrame(() => mapRef.current?.recenter());
  };

  const handleMapPress = useCallback(async (lat: number, lon: number) => {
    setSelectedLat(lat);
    setSelectedLon(lon);
    latestCoordsRef.current = { lat, lon };

    const coordsStr = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    setSelectedAddress(coordsStr);
    setQuery(coordsStr);

    try {
      const addr = await getAddressFromCoords(lat, lon);
      if (latestCoordsRef.current?.lat === lat && latestCoordsRef.current?.lon === lon) {
        if (addr) {
          setSelectedAddress(addr);
          setQuery(addr);
        }
      }
    } catch {
      // Keep coordinates as fallback
    }
  }, []);

  const handleUseCurrent = async () => {
    setLoadingLoc(true);
    try {
      const loc = await getCurrentLocation();
      if (loc) {
        setSelectedLat(loc.latitude);
        setSelectedLon(loc.longitude);
        latestCoordsRef.current = { lat: loc.latitude, lon: loc.longitude };

        const coordsStr = `${loc.latitude.toFixed(5)}, ${loc.longitude.toFixed(5)}`;
        setSelectedAddress(coordsStr);
        setQuery(coordsStr);

        requestAnimationFrame(() => mapRef.current?.recenter());
        
        const addr = await getAddressFromCoords(loc.latitude, loc.longitude);
        if (latestCoordsRef.current?.lat === loc.latitude && latestCoordsRef.current?.lon === loc.longitude) {
          if (addr) {
            setSelectedAddress(addr);
            setQuery(addr);
          }
        }
      }
    } catch {
      // Ignore
    } finally {
      setLoadingLoc(false);
    }
  };

  const handleSave = () => {
    if (selectedLat != null && selectedLon != null && selectedAddress) {
      onSave({ address: selectedAddress, latitude: selectedLat, longitude: selectedLon });
    }
  };

  const markers = useMemo(
    () =>
      selectedLat != null && selectedLon != null
        ? [{ id: 'selected', latitude: selectedLat, longitude: selectedLon, title: selectedAddress, pinColor: '#0C73ED' }]
        : [],
    [selectedLat, selectedLon, selectedAddress],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Top bar */}
      <View style={{ backgroundColor: colors.primary, paddingTop: 56, paddingBottom: 12 }} className="px-4">
        <View className="flex-row items-center gap-3">
          <TouchableOpacity onPress={onBack} activeOpacity={0.7} className="pr-2">
            <Text className="text-xl text-white">&larr;</Text>
          </TouchableOpacity>
          <View className="relative flex-1">
            <TextInput
              placeholder="Search location..."
              placeholderTextColor="rgba(255,255,255,0.5)"
              value={query}
              onChangeText={handleSearch}
              style={{
                backgroundColor: 'rgba(255,255,255,0.2)',
                borderRadius: 10,
                color: '#fff',
                paddingHorizontal: 14,
                paddingVertical: 10,
                fontSize: 15,
              }}
            />
            {searching ? (
              <ActivityIndicator size="small" color="#fff" style={{ position: 'absolute', right: 12, top: 12 }} />
            ) : query.length > 0 ? (
              <TouchableOpacity onPress={handleClearSearch} style={{ position: 'absolute', right: 10, top: 8 }} className="p-1">
                <Text className="text-lg font-bold text-white/70">&times;</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
        {showResults && (
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 12,
              marginTop: 8,
              maxHeight: 180,
            }}
          >
            <FlatList
              data={results}
              keyExtractor={(_, i) => `r${i}`}
              renderItem={({ item }) => (
                <TouchableOpacity onPress={() => selectResult(item)} className="px-4 py-3" activeOpacity={0.7}>
                  <Text style={{ color: colors.text, fontSize: 13 }} numberOfLines={2}>
                    {item.displayName}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        )}
      </View>

      {/* Map */}
      <View style={{ flex: 1 }}>
        {initialRegion ? (
          <AppMapView ref={mapRef} initialRegion={initialRegion} markers={markers} onPress={handleMapPress} autoFitOverview={false} />
        ) : (
          <View style={{ flex: 1, backgroundColor: colors.surfaceAlt }} className="items-center justify-center">
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        )}
      </View>

      {/* Bottom bar */}
      <View style={{ backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1 }} className="px-4 pt-3 pb-8">
        {selectedAddress ? (
          <Text style={{ color: colors.text, fontSize: 13 }} className="mb-3 text-center" numberOfLines={2}>
            {selectedAddress}
          </Text>
        ) : null}
        <View className="flex-row gap-3">
          <TouchableOpacity
            onPress={handleUseCurrent}
            disabled={loadingLoc}
            activeOpacity={0.8}
            style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1 }}
            className="flex-1 items-center justify-center rounded-2xl py-3.5"
          >
            {loadingLoc ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 14 }}>Current Location</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleSave}
            activeOpacity={0.9}
            style={{ backgroundColor: colors.primary, opacity: selectedLat != null ? 1 : 0.5 }}
            className="flex-1 items-center rounded-2xl py-3.5"
            disabled={selectedLat == null}
          >
            <Text className="text-base font-bold text-white">Save</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
