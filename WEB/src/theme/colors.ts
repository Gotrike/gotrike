export const colors = {
  primary: '#22c55e',
  primaryDark: '#16a34a',
  primaryLight: '#4ade80',
  navy: '#0d2344',
  navyLight: '#1a3a6b',

  background: '#f9fafb',
  surface: '#ffffff',
  surfaceAlt: '#f3f4f6',

  text: '#111827',
  textSecondary: '#6b7280',
  textTertiary: '#9ca3af',

  border: '#e5e7eb',
  borderLight: '#f3f4f6',

  white: '#ffffff',
  error: '#ef4444',
  sidebar: '#111827',
  sidebarText: '#d1d5db',
  sidebarActive: '#22c55e',
} as const;

export type ThemeColors = typeof colors;
