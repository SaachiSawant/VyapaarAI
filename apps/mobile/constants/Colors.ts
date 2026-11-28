export type ThemeMode = 'light' | 'dark';

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  bgSecondary: string;
  card: string;
  surface: string;
  border: string;
  borderStrong: string;
  text: string;
  sub: string;
  faint: string;
  primary: string;
  primaryText: string;
  navy: string;
  navyDeep: string;
  accent: string;
  accentLift: string;
  accentSoft: string;
  success: string;
  successBg: string;
  successLift: string;
  warning: string;
  warningBg: string;
  warningLift: string;
  error: string;
  errorBg: string;
  violet: string;
  violetBg: string;
  heroBgStart: string;
  heroBgMid: string;
  heroBgEnd: string;
  heroBorder: string;
  terminalBg: string;
  terminalBorder: string;
  terminalText: string;
  whatsappBg: string;
  whatsappBubble: string;
  whatsappText: string;
  tabBarBg: string;
  veil: string;
  skeletonBase: string;
  skeletonHighlight: string;
}

export const Colors: Record<ThemeMode, ThemePalette> = {
  light: {
    mode: 'light',
    bg: '#F5F7FA',
    bgSecondary: '#EDF1F6',
    card: '#FFFFFF',
    surface: '#F8FAFC',
    border: '#E2E8F0',
    borderStrong: '#CBD5E1',
    text: '#0F172A',
    sub: '#475569',
    faint: '#64748B',
    primary: '#132B4C',
    primaryText: '#FFFFFF',
    navy: '#132B4C',
    navyDeep: '#0F2342',
    accent: '#3898B8',
    accentLift: '#7FC5DD',
    accentSoft: 'rgba(56, 152, 184, 0.12)',
    success: '#15803D',
    successBg: '#DCFCE7',
    successLift: '#6EE7B7',
    warning: '#B45309',
    warningBg: '#FEF3C7',
    warningLift: '#FCD34D',
    error: '#B91C1C',
    errorBg: '#FEE2E2',
    violet: '#3E5C8A',
    violetBg: 'rgba(62, 92, 138, 0.12)',
    heroBgStart: '#0F2342',
    heroBgMid: '#1E3A5F',
    heroBgEnd: '#132B4C',
    heroBorder: 'rgba(255, 255, 255, 0.10)',
    terminalBg: '#0F172A',
    terminalBorder: '#1E293B',
    terminalText: 'rgba(226, 232, 240, 0.90)',
    whatsappBg: '#075E54',
    whatsappBubble: '#DCF8C6',
    whatsappText: '#1E3A24',
    tabBarBg: 'rgba(255, 255, 255, 0.95)',
    veil: 'rgba(15, 23, 42, 0.45)',
    skeletonBase: '#E2E8F0',
    skeletonHighlight: '#F1F5F9',
  },
  dark: {
    mode: 'dark',
    bg: '#0A0F1A',
    bgSecondary: '#0E1525',
    card: '#111827',
    surface: '#1A2235',
    border: '#1E2D45',
    borderStrong: '#2D4163',
    text: '#F0F6FF',
    sub: '#94A3B8',
    faint: '#64748B',
    primary: '#3898B8',
    primaryText: '#FFFFFF',
    navy: '#132B4C',
    navyDeep: '#050D1A',
    accent: '#7FC5DD',
    accentLift: '#7FC5DD',
    accentSoft: 'rgba(56, 152, 184, 0.18)',
    success: '#4ADE80',
    successBg: 'rgba(74, 222, 128, 0.14)',
    successLift: '#6EE7B7',
    warning: '#FCD34D',
    warningBg: 'rgba(252, 211, 77, 0.14)',
    warningLift: '#FCD34D',
    error: '#FCA5A5',
    errorBg: 'rgba(252, 165, 165, 0.14)',
    violet: '#93B4E8',
    violetBg: 'rgba(147, 180, 232, 0.14)',
    heroBgStart: '#050D1A',
    heroBgMid: '#0D1E38',
    heroBgEnd: '#102646',
    heroBorder: 'rgba(56, 152, 184, 0.35)',
    terminalBg: '#0D1117',
    terminalBorder: '#1E2D45',
    terminalText: '#D1FAE5',
    whatsappBg: '#064E46',
    whatsappBubble: '#1A3B2B',
    whatsappText: '#E2FBE9',
    tabBarBg: 'rgba(17, 24, 39, 0.96)',
    veil: 'rgba(0, 0, 0, 0.72)',
    skeletonBase: '#1A2235',
    skeletonHighlight: '#24304A',
  },
};
