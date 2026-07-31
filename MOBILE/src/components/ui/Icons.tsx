import React from 'react';
import Svg, { Circle, Path, Rect, Line, Polyline } from 'react-native-svg';
import { useTheme } from '../../theme/useTheme';

interface IconProps {
  size?: number;
  color?: string;
}

export function PassengerIcon({ size = 48, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.primary;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Circle cx="24" cy="14" r="7" stroke={c} strokeWidth={2.5} />
      <Path d="M10 40c0-7.732 6.268-14 14-14s14 6.268 14 14" stroke={c} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

export function DriverIcon({ size = 48, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.primary;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Rect x="8" y="18" width="32" height="18" rx="4" stroke={c} strokeWidth={2.5} />
      <Circle cx="16" cy="38" r="3" stroke={c} strokeWidth={2.5} />
      <Circle cx="32" cy="38" r="3" stroke={c} strokeWidth={2.5} />
      <Rect x="12" y="24" width="24" height="4" rx="1" stroke={c} strokeWidth={1.5} />
      <Rect x="20" y="18" width="8" height="6" rx="2" fill={c} />
    </Svg>
  );
}

export function UploadIcon({ size = 48, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.primary;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Path d="M24 33V15m0 0-7 7m7-7 7 7" stroke={c} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M40 30v6a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4v-6" stroke={c} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

export function ImageIcon({ size = 48, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.primary;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Rect x="6" y="8" width="36" height="32" rx="4" stroke={c} strokeWidth={2.5} />
      <Circle cx="16" cy="18" r="3" stroke={c} strokeWidth={2.5} />
      <Path d="m6 34 10-10 8 8 6-6 12 12" stroke={c} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function EyeIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.textSecondary;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <Circle cx="12" cy="12" r="3" />
    </Svg>
  );
}

export function EyeOffIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.textSecondary;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <Path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <Line x1="1" y1="1" x2="23" y2="23" />
      <Path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
    </Svg>
  );
}

export function HomeIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </Svg>
  );
}

export function ClipboardListIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="8" y="2" width="8" height="4" rx="1" />
      <Path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2" />
      <Path d="M12 11h4" /><Path d="M12 16h4" /><Path d="M8 11h.01" /><Path d="M8 16h.01" />
    </Svg>
  );
}

export function EditIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
      <Path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
    </Svg>
  );
}

export function CloseIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M18 6L6 18" /><Path d="M6 6l12 12" />
    </Svg>
  );
}

export function UserIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
      <Circle cx="12" cy="7" r="4" />
    </Svg>
  );
}

export function TricycleIcon({ size = 48, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.primary;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill={c}>
      <Path d="M83.7,46H88c1.1,0,2-0.9,2-2c0-1.11-0.9-2-2-2h-4.3c-0.86-2.89-3.54-5-6.7-5c-3.17,0-5.85,2.11-6.71,5H66c-1.11,0-2,0.89-2,2c0,1.1,0.89,2,2,2h4.29c0.86,2.89,3.54,5,6.71,5C80.16,51,82.84,48.89,83.7,46z M77,47c-1.66,0-3-1.35-3-3c0-1.66,1.34-3,3-3c1.65,0,3,1.34,3,3C80,45.65,78.65,47,77,47z" />
      <Path d="M25,58h24c1.1,0,2-0.9,2-2V37c0-1.11-0.9-2-2-2H25c-1.11,0-2,0.89-2,2v19C23,57.1,23.89,58,25,58z M27,39h20v15H27V39z" />
      <Path d="M25,68h24c1.1,0,2-0.9,2-2c0-1.11-0.9-2-2-2H25c-1.11,0-2,0.89-2,2C23,67.1,23.89,68,25,68z" />
      <Path d="M89,7H65c-3.31,0-6,2.69-6,6v4H18c-3.86,0-7,3.14-7,7c0,2.78,1.64,5.19,4,6.31v29.37C14.09,59.25,13.07,59,12,59c-3.86,0-7,3.14-7,7v20c0,3.86,3.14,7,7,7s7-3.14,7-7v-8h51v8c0,3.86,3.14,7,7,7s7-3.14,7-7v-8c2.2,0,4-1.8,4-4V57c0-3.31-2.7-6-6-6h-5h-5c-3.31,0-6,2.69-6,6v7h-7V31h6c1.06,0,2.09-0.29,3-0.82c1.81,1.06,4.19,1.06,6,0c1.81,1.06,4.19,1.06,6,0c1.81,1.06,4.19,1.06,6,0c0.9,0.53,1.93,0.82,3,0.82c3.3,0,6-2.69,6-6V13C95,9.69,92.3,7,89,7z M15,86c0,1.65-1.35,3-3,3c-1.66,0-3-1.35-3-3v-8h6V86z M15,74H9v-8c0-1.66,1.34-3,3-3c1.65,0,3,1.34,3,3V74z M80,86c0,1.65-1.35,3-3,3c-1.66,0-3-1.35-3-3v-8h6V86z M70,57c0-1.1,0.89-2,2-2h10c1.1,0,2,0.9,2,2v17H70V57z M55,74H19V31h36V74z M66,68v6h-7v-6H66z M18,27c-1.66,0-3-1.35-3-3c0-1.66,1.34-3,3-3h41v4c0,0.7,0.12,1.37,0.35,2H18z M91,25c0,1.1-0.9,2-2,2c-0.77,0-1.27-0.44-1.5-0.7c-0.38-0.43-0.93-0.68-1.5-0.68c-0.58,0-1.13,0.25-1.51,0.68C84.26,26.56,83.77,27,83,27s-1.27-0.44-1.5-0.7c-0.76-0.87-2.25-0.87-3.01,0C78.26,26.56,77.77,27,77,27s-1.27-0.44-1.5-0.7c-0.76-0.87-2.25-0.87-3.01,0C72.26,26.56,71.77,27,71,27s-1.27-0.44-1.5-0.7c-0.76-0.87-2.25-0.87-3.01,0C66.26,26.56,65.77,27,65,27c-1.11,0-2-0.9-2-2v-4h28V25z M91,17H63v-4c0-1.1,0.89-2,2-2h24c1.1,0,2,0.9,2,2V17z" />
    </Svg>
  );
}

export function SettingsIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="3" />
      <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </Svg>
  );
}

export function ChevronLeftIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="15 18 9 12 15 6" />
    </Svg>
  );
}

export function ChevronRightIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="9 18 15 12 9 6" />
    </Svg>
  );
}

export function PlusIcon({ size = 24, color }: IconProps) {
  const c = color || '#fff';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2.5} strokeLinecap="round">
      <Line x1="12" y1="5" x2="12" y2="19" />
      <Line x1="5" y1="12" x2="19" y2="12" />
    </Svg>
  );
}

export function PhoneIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </Svg>
  );
}

export function RecenterIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="3" />
      <Path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </Svg>
  );
}

export function MapPinIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.primary;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <Circle cx="12" cy="10" r="3" />
    </Svg>
  );
}

export function StarIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.primary;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={c}>
      <Path d="M12 2l2.9 6.26 6.9.6-5.2 4.52 1.6 6.74L12 17.77l-6.2 3.35 1.6-6.74-5.2-4.52 6.9-.6L12 2z" />
    </Svg>
  );
}

export function BellIcon({ size = 24, color }: IconProps) {
  const { colors } = useTheme();
  const c = color || colors.primary;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <Path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </Svg>
  );
}
