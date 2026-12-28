import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

export type ThemeMode = 'light' | 'dark';

export interface AppPalette {
  mode: ThemeMode;
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  overlay: string;
  inputBg: string;
}

const LIGHT_PALETTE: AppPalette = {
  mode: 'light',
  isDark: false,
  bg: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceAlt: '#FAFBFD',
  border: '#EAECEF',
  text: '#0F1115',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  pillBg: '#FFF6EF',
  pillBorder: 'rgba(255, 107, 0, 0.18)',
  pillText: '#C2410C',
  overlay: 'rgba(15, 17, 21, 0.42)',
  inputBg: '#FAFBFD',
};

const DARK_PALETTE: AppPalette = {
  mode: 'dark',
  isDark: true,
  bg: '#0B0D12',
  surface: '#141821',
  surfaceAlt: '#1B202C',
  border: '#262C3A',
  text: '#F5F7FA',
  textSecondary: '#C0C7D6',
  textMuted: '#8B95A7',
  pillBg: 'rgba(255, 107, 0, 0.14)',
  pillBorder: 'rgba(255, 107, 0, 0.32)',
  pillText: '#FF9B52',
  overlay: 'rgba(0, 0, 0, 0.65)',
  inputBg: '#1B202C',
};

interface ThemeContextValue {
  theme: AppPalette;
  mode: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
}

const STORAGE_KEY = 'jiya-one-theme-mode';

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('light');

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        setModeState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setModeState((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // ignore storage errors
        }
      }
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const theme = mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
    return {
      theme,
      mode,
      isDark: mode === 'dark',
      toggleTheme,
      setMode,
    };
  }, [mode, toggleTheme, setMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: LIGHT_PALETTE,
      mode: 'light',
      isDark: false,
      toggleTheme: () => undefined,
      setMode: () => undefined,
    };
  }
  return ctx;
}
