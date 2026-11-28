import { Platform, ViewStyle } from 'react-native';

export const Shadows = {
  card: (isDark: boolean): ViewStyle =>
    Platform.select({
      ios: {
        shadowColor: isDark ? '#000000' : '#0F172A',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: isDark ? 0.35 : 0.08,
        shadowRadius: 18,
      },
      android: {
        elevation: isDark ? 4 : 3,
      },
      default: {
        boxShadow: isDark
          ? '0 8px 24px rgba(0, 0, 0, 0.35)'
          : '0 2px 6px rgba(15, 23, 42, 0.05), 0 10px 26px rgba(15, 23, 42, 0.07)',
      } as ViewStyle,
    }) ?? {},
  hero: (isDark: boolean): ViewStyle =>
    Platform.select({
      ios: {
        shadowColor: isDark ? '#3898B8' : '#132B4C',
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: isDark ? 0.22 : 0.3,
        shadowRadius: 28,
      },
      android: {
        elevation: 8,
      },
      default: {
        boxShadow: isDark
          ? '0 0 0 1px rgba(56, 152, 184, 0.35), 0 18px 40px rgba(0, 0, 0, 0.55)'
          : '0 18px 40px rgba(19, 43, 76, 0.32)',
      } as ViewStyle,
    }) ?? {},
};
