import React from 'react';
import { StyleSheet, View } from 'react-native';

interface MapNavigationArrowProps {
  color?: string;
}

/**
 * Pure View navigation arrow — chevron at top = geographic north when Marker.rotation is 0.
 * Driver page applies markerHeadingRotation() so the tip points where you are facing.
 */
function MapNavigationArrow({ color = '#4285F4' }: MapNavigationArrowProps) {
  return (
    <View collapsable={false} style={styles.outer}>
      <View style={styles.glow} />
      <View style={[styles.body, { backgroundColor: color }]}>
        <View style={styles.chevronLeft} />
        <View style={styles.chevronRight} />
      </View>
    </View>
  );
}

export default React.memo(MapNavigationArrow);

const styles = StyleSheet.create({
  outer: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(66,133,244,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(66,133,244,0.25)',
  },
  body: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 8,
  },
  chevronLeft: {
    position: 'absolute',
    width: 3,
    height: 11,
    borderRadius: 1.5,
    backgroundColor: '#fff',
    transform: [{ rotate: '-35deg' }, { translateX: -3 }, { translateY: -1 }],
  },
  chevronRight: {
    position: 'absolute',
    width: 3,
    height: 11,
    borderRadius: 1.5,
    backgroundColor: '#fff',
    transform: [{ rotate: '35deg' }, { translateX: 3 }, { translateY: -1 }],
  },
});
