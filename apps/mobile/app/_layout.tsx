import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppErrorBoundary } from '../src/components/AppErrorBoundary';
import { UpdatePrompt } from '../src/components/UpdatePrompt';
import { AuthProvider } from '../src/services/auth-context';
import { ThemeProvider, useTheme } from '../src/services/theme-context';

function useWebFonts() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const links = [
      {
        id: 'jiya-font-satoshi',
        href: 'https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700&display=swap',
      },
      {
        id: 'jiya-font-inter',
        href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
      },
    ];
    for (const item of links) {
      if (!document.getElementById(item.id)) {
        const el = document.createElement('link');
        el.id = item.id;
        el.rel = 'stylesheet';
        el.href = item.href;
        document.head.appendChild(el);
      }
    }
    document.body.style.fontFamily = 'Inter, system-ui, -apple-system, sans-serif';
  }, []);
}

function RootNavigator() {
  const { isDark, theme } = useTheme();
  useWebFonts();
  return (
    <SafeAreaView
      edges={['top', 'right', 'bottom', 'left']}
      style={{ flex: 1, backgroundColor: theme.bg }}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={theme.bg} translucent={false} />
      <Stack screenOptions={{ headerShown: false }} />
      <UpdatePrompt />
    </SafeAreaView>
  );
}

export default function RootLayout() {
  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}
