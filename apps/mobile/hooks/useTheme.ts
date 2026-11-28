import { useColorScheme } from 'react-native';
import { Colors, ThemeMode, ThemePalette } from '../constants/Colors';
import { useAppStore } from './useAppStore';

export function useTheme(): {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemePalette;
  preference: 'system' | 'light' | 'dark';
  toggleTheme: () => void;
} {
  const systemScheme = useColorScheme();
  const preference = useAppStore((s) => s.themePreference);
  const setThemePreference = useAppStore((s) => s.setThemePreference);

  const mode: ThemeMode =
    preference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  const isDark = mode === 'dark';

  const toggleTheme = () => {
    setThemePreference(isDark ? 'light' : 'dark');
  };

  return {
    mode,
    isDark,
    colors: Colors[mode],
    preference,
    toggleTheme,
  };
}
