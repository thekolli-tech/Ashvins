/**
 * G-Health Design Tokens
 * Brand palette derived from the official G-Health logo (black + vibrant orange).
 * Designed with high contrast and large touch targets for senior accessibility.
 */
export const brandColors = {
  obsidian: '#0F1115',
  obsidianSoft: '#1B1F27',
  pulseOrange: '#FF6B00',
  pulseOrangeBright: '#FF8A00',
  pulseOrangeDeep: '#D95300',
  pulseOrangeTint: '#FFF3E8',
} as const;

export const fontFamilies = {
  display: 'Satoshi',
  sans: 'Inter',
} as const;

export const lightTheme = {
  background: '#F8F9FB',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F3F6',
  border: '#DFE3EA',
  textPrimary: '#0F1115',
  textSecondary: '#475061',
  textInverse: '#FFFFFF',
  accent: brandColors.pulseOrange,
  accentPressed: brandColors.pulseOrangeDeep,
  accentSoft: brandColors.pulseOrangeTint,
  success: '#137A48',
  warning: '#B45309',
  danger: '#B91C1C',
  info: '#1D4ED8',
} as const;

export const darkTheme = {
  background: '#0C0E12',
  surface: '#161A22',
  surfaceMuted: '#202632',
  border: '#2E3646',
  textPrimary: '#F8FAFC',
  textSecondary: '#B6C0D1',
  textInverse: '#0F1115',
  accent: brandColors.pulseOrangeBright,
  accentPressed: brandColors.pulseOrange,
  accentSoft: '#331B08',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F87171',
  info: '#60A5FA',
} as const;

export const typography = {
  fontSize: {
    caption: 13,
    body: 16,
    bodyLarge: 18,
    title: 22,
    headline: 28,
    display: 34,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.45,
    relaxed: 1.6,
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const accessibility = {
  minTouchTarget: 52, // dp — generous for senior usability
  highContrastRatio: 4.5,
} as const;
