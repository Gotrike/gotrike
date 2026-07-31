import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  TextInput,
  Dimensions,
} from 'react-native';
import { useTheme } from '../../theme/useTheme';
import AppMapView from '../../components/maps/AppMapView';
import LocationPickerScreen from './LocationPickerScreen';
import savedLocationService from '../../services/savedLocationService';
import { SavedLocation } from '../../types/savedLocation';
import { MapPinIcon, PlusIcon, CloseIcon } from '../../components/ui/Icons';

interface LocationResult {
  address: string;
  latitude: number;
  longitude: number;
}

interface SavedLocationsScreenProps {
  onBack: () => void;
}

type ViewMode = 'list' | 'map' | 'name';

const MAP_H = Dimensions.get('window').height * 0.32;

export default function SavedLocationsScreen({ onBack }: SavedLocationsScreenProps) {
  const { colors } = useTheme();
  const [view, setView] = useState<ViewMode>('list');
  const [locations, setLocations] = useState<SavedLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pendingLocation, setPendingLocation] = useState<LocationResult | null>(null);
  const [locationName, setLocationName] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const loadLocations = useCallback(async () => {
    setLoading(true);
    try {
      const data = await savedLocationService.getSavedLocations();
      setLocations(data);
      setSelectedId((prev) => {
        if (prev && data.some((loc) => loc.id === prev)) return prev;
        return data[0]?.id ?? null;
      });
    } catch {
      setLocations([]);
      setSelectedId(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const selectedLocation = locations.find((loc) => loc.id === selectedId) ?? locations[0] ?? null;

  const handleMapSave = (loc: LocationResult) => {
    setPendingLocation(loc);
    setLocationName('');
    setView('name');
  };

  const handleConfirmSave = async () => {
    if (!pendingLocation) return;
    const trimmedName = locationName.trim();
    if (!trimmedName) {
      Alert.alert('Name required', 'Give this place a name (e.g. Home, Work).');
      return;
    }

    setSaving(true);
    try {
      const saved = await savedLocationService.createSavedLocation({
        name: trimmedName,
        address: pendingLocation.address,
        latitude: pendingLocation.latitude,
        longitude: pendingLocation.longitude,
      });
      setPendingLocation(null);
      setLocationName('');
      setSelectedId(saved.id);
      setView('list');
      await loadLocations();
    } catch (error: any) {
      Alert.alert('Unable to save', error?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (location: SavedLocation) => {
    Alert.alert('Delete location', `Remove "${location.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await savedLocationService.deleteSavedLocation(location.id);
            if (selectedId === location.id) {
              setSelectedId(null);
            }
            await loadLocations();
          } catch (error: any) {
            Alert.alert('Unable to delete', error?.message || 'Please try again.');
          }
        },
      },
    ]);
  };

  if (view === 'map') {
    return (
      <LocationPickerScreen
        onBack={() => setView('list')}
        onSave={handleMapSave}
      />
    );
  }

  if (view === 'name' && pendingLocation) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ backgroundColor: colors.primary }} className="px-6 pb-6 pt-16">
          <View className="flex-row items-center gap-4">
            <TouchableOpacity onPress={() => setView('map')} activeOpacity={0.7}>
              <Text className="text-2xl text-white">&larr;</Text>
            </TouchableOpacity>
            <Text className="text-xl font-bold text-white">Name this place</Text>
          </View>
        </View>

        <View className="flex-1 px-5 pt-6">
          <Text style={{ color: colors.textSecondary, fontSize: 13 }} className="mb-2">
            SAVED ADDRESS
          </Text>
          <Text style={{ color: colors.text, fontSize: 15 }} className="mb-6" numberOfLines={3}>
            {pendingLocation.address}
          </Text>

          <Text style={{ color: colors.textSecondary, fontSize: 13 }} className="mb-2">
            PLACE NAME
          </Text>
          <TextInput
            value={locationName}
            onChangeText={setLocationName}
            placeholder="e.g. Home, Work, School"
            placeholderTextColor={colors.textTertiary}
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              color: colors.text,
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 14,
              fontSize: 16,
            }}
            autoFocus
          />

          <TouchableOpacity
            onPress={handleConfirmSave}
            disabled={saving}
            activeOpacity={0.9}
            style={{ backgroundColor: colors.primary, opacity: saving ? 0.6 : 1 }}
            className="mt-8 items-center rounded-2xl py-4"
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-base font-bold text-white">Save location</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const mapRegion = selectedLocation
    ? {
        latitude: Number(selectedLocation.latitude),
        longitude: Number(selectedLocation.longitude),
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      }
    : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ backgroundColor: colors.primary }} className="px-6 pb-4 pt-16">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-4 flex-1">
            <TouchableOpacity onPress={onBack} activeOpacity={0.7}>
              <Text className="text-2xl text-white">&larr;</Text>
            </TouchableOpacity>
            <View className="flex-1">
              <Text className="text-xl font-bold text-white">Saved Locations</Text>
              <Text className="mt-0.5 text-sm text-white/80">Use these when booking a ride</Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => setView('map')}
            activeOpacity={0.85}
            style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
            className="h-10 w-10 items-center justify-center rounded-full"
          >
            <PlusIcon size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ height: MAP_H, backgroundColor: colors.surfaceAlt }}>
        {selectedLocation && mapRegion ? (
          <AppMapView
            initialRegion={mapRegion}
            markers={[
              {
                id: selectedLocation.id,
                latitude: mapRegion.latitude,
                longitude: mapRegion.longitude,
                title: selectedLocation.name,
                pinColor: colors.primary,
              },
            ]}
            mapInteractive={false}
          />
        ) : (
          <View className="flex-1 items-center justify-center px-8">
            <MapPinIcon size={40} color={colors.textTertiary} />
            <Text style={{ color: colors.textTertiary }} className="mt-3 text-center text-sm">
              Add a location on the map to reuse it when requesting a ride
            </Text>
          </View>
        )}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : locations.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text style={{ color: colors.textSecondary }} className="mb-4 text-center text-sm">
            No saved locations yet
          </Text>
          <TouchableOpacity
            onPress={() => setView('map')}
            activeOpacity={0.9}
            style={{ backgroundColor: colors.primary }}
            className="flex-row items-center gap-2 rounded-2xl px-6 py-3.5"
          >
            <PlusIcon size={18} color="#fff" />
            <Text className="font-bold text-white">Add location</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={locations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          renderItem={({ item }) => {
            const isSelected = item.id === selectedId;
            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setSelectedId(item.id)}
                style={{
                  backgroundColor: colors.surface,
                  borderColor: isSelected ? colors.primary : colors.border,
                  borderWidth: isSelected ? 2 : 1,
                  borderRadius: 14,
                }}
                className="mb-3 flex-row items-center gap-3 p-4"
              >
                <View
                  style={{ backgroundColor: colors.primary + '18' }}
                  className="h-10 w-10 items-center justify-center rounded-full"
                >
                  <MapPinIcon size={20} color={colors.primary} />
                </View>
                <View className="flex-1">
                  <Text style={{ color: colors.text }} className="text-base font-bold">
                    {item.name}
                  </Text>
                  {item.address ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }} className="mt-0.5" numberOfLines={2}>
                      {item.address}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={() => handleDelete(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  className="p-1"
                >
                  <CloseIcon size={18} color={colors.textTertiary} />
                </TouchableOpacity>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}
