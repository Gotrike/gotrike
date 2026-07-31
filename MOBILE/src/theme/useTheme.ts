import { useColorScheme } from 'react-native';
import { lightColors, darkColors } from './colors';

export function useTheme() {
  const isDark = useColorScheme() === 'dark';
  const colors = isDark ? darkColors : lightColors;
  return { colors, isDark };
}
