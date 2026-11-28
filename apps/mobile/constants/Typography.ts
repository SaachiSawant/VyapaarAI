import { Platform } from 'react-native';

export const FontFamily = {
  ui: 'PlusJakartaSans_400Regular',
  uiMedium: 'PlusJakartaSans_500Medium',
  uiSemi: 'PlusJakartaSans_600SemiBold',
  uiBold: 'PlusJakartaSans_700Bold',
  uiExtra: 'PlusJakartaSans_800ExtraBold',
  display: 'Sora_700Bold',
  displayExtra: 'Sora_800ExtraBold',
  mono: Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
  }),
} as const;

export const Typography = {
  heroAmount: {
    fontFamily: FontFamily.displayExtra,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -0.8,
  },
  h1: {
    fontFamily: FontFamily.displayExtra,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
  },
  h2: {
    fontFamily: FontFamily.display,
    fontSize: 18,
    lineHeight: 24,
  },
  title: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 15.5,
    lineHeight: 21,
  },
  body: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  bodySmall: {
    fontFamily: FontFamily.uiMedium,
    fontSize: 12.5,
    lineHeight: 18,
  },
  caption: {
    fontFamily: FontFamily.uiBold,
    fontSize: 11.5,
    lineHeight: 16,
  },
  label: {
    fontFamily: FontFamily.uiExtra,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 1.4,
    textTransform: 'uppercase' as const,
  },
} as const;
