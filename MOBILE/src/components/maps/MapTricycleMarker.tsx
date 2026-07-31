import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { TricycleIcon } from '../ui/Icons';

interface MapTricycleMarkerProps {
  size?: number;
  /** Tricycle icon color. */
  color?: string;
  /** Circle fill behind the icon. */
  backgroundColor?: string;
  /** Ring around the circle (matches or accents the background). */
  borderColor?: string;
}

/** Tricycle asset oriented north at Marker rotation 0. */
export default function MapTricycleMarker({
  size = 48,
  color = '#0C73ED',
  backgroundColor = '#ffffff',
  borderColor = '#e5e7eb',
}: MapTricycleMarkerProps) {
  const iconSize = Math.round(size * 0.72);
  const radius = size / 2 - 2;

  return (
    <View
      collapsable={false}
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.22,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
        elevation: 5,
      }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: 'absolute' }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill={backgroundColor}
          stroke={borderColor}
          strokeWidth={3}
        />
      </Svg>
      <View style={{ transform: [{ rotate: '-90deg' }] }}>
        <TricycleIcon size={iconSize} color={color} />
      </View>
    </View>
  );
}
