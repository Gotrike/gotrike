export const lightColors = {
  primary: '#0C73ED',
  primaryDark: '#0a5cbd',
  primaryLight: '#3d92f2',

  background: '#ffffff',
  surface: '#ffffff',
  surfaceAlt: '#f9fafb',

  text: '#111827',
  textSecondary: '#6b7280',
  textTertiary: '#9ca3af',

  border: '#e5e7eb',
  borderLight: '#f3f4f6',

  white: '#ffffff',
  error: '#ef4444',
  overlay: 'rgba(0,0,0,0.5)',
  shadow: 'rgba(12,115,237,0.4)',
} as const;

export const darkColors = {
  primary: '#3d92f2',
  primaryDark: '#60a5fa',
  primaryLight: '#0a5cbd',

  background: '#030712',
  surface: '#111827',
  surfaceAlt: '#1f2937',

  text: '#f9fafb',
  textSecondary: '#d1d5db',
  textTertiary: '#6b7280',

  border: '#374151',
  borderLight: '#1f2937',

  white: '#ffffff',
  error: '#f87171',
  overlay: 'rgba(0,0,0,0.7)',
  shadow: 'rgba(12,115,237,0.3)',
} as const;

export type ThemeColors = typeof lightColors;
