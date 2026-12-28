import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type ViewStyle,
} from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { useTheme } from '../services/theme-context';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduced(Boolean(enabled));
      })
      .catch(() => undefined);

    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      if (mounted) setReduced(Boolean(enabled));
    });

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq.matches) setReduced(true);
      const handler = (e: MediaQueryListEvent) => {
        if (mounted) setReduced(e.matches);
      };
      mq.addEventListener?.('change', handler);
      return () => {
        mounted = false;
        sub?.remove?.();
        mq.removeEventListener?.('change', handler);
      };
    }

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
}

export function FadeReveal({
  children,
  delay = 0,
  offsetY = 10,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  offsetY?: number;
  style?: ViewStyle;
}) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reduced ? 0 : offsetY)).current;

  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 280,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 320,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, opacity, reduced, translateY]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

export function PulseBeacon({
  color = brandColors.pulseOrange,
  size = 8,
}: {
  color?: string;
  size?: number;
}) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const ringOpacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scale, {
            toValue: 2.1,
            duration: 1600,
            easing: Easing.out(Easing.quad),
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(scale, { toValue: 1, duration: 0, useNativeDriver: Platform.OS !== 'web' }),
        ]),
        Animated.sequence([
          Animated.timing(ringOpacity, {
            toValue: 0,
            duration: 1600,
            easing: Easing.out(Easing.quad),
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(ringOpacity, { toValue: 0.45, duration: 0, useNativeDriver: Platform.OS !== 'web' }),
        ]),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, ringOpacity, scale]);

  return (
    <View style={{ width: size * 2, height: size * 2, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: 999,
          backgroundColor: color,
          opacity: ringOpacity,
          transform: [{ scale }],
        }}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: 999,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function AnimatedProgressBar({
  progress,
  color = brandColors.pulseOrange,
  height = 8,
}: {
  progress: number; // 0..1
  color?: string;
  height?: number;
}) {
  const { theme } = useTheme();
  const clamped = Math.max(0, Math.min(1, progress));
  const widthAnim = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      widthAnim.setValue(clamped);
      return;
    }
    Animated.timing(widthAnim, {
      toValue: clamped,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped, reduced, widthAnim]);

  const widthInterpolate = widthAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={{
        height,
        borderRadius: 999,
        backgroundColor: theme.isDark ? 'rgba(255,255,255,0.08)' : '#ECEFF3',
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          height: '100%',
          borderRadius: 999,
          backgroundColor: color,
          width: widthInterpolate,
        }}
      />
    </View>
  );
}

export function RingGauge({
  value,
  max,
  size = 86,
  label,
  sublabel,
  color = brandColors.pulseOrange,
}: {
  value: number;
  max: number;
  size?: number;
  label: string;
  sublabel?: string;
  color?: string;
}) {
  const { theme } = useTheme();
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const deg = Math.round(ratio * 360);
  const track = theme.isDark ? '#252C3B' : '#EAECEF';

  return (
    <View
      style={[
        styles.ringOuter,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: track,
          borderWidth: 6,
        },
        Platform.OS === 'web'
          ? ({
              borderWidth: 0,
              backgroundImage: `conic-gradient(${color} ${deg}deg, ${track} ${deg}deg 360deg)`,
              padding: 6,
            } as unknown as object)
          : undefined,
      ]}
    >
      <View
        style={[
          styles.ringInner,
          {
            backgroundColor: theme.surface,
            borderRadius: (size - 12) / 2,
          },
        ]}
      >
        <Text style={[styles.ringValue, { color: theme.text }]}>{label}</Text>
        {sublabel ? (
          <Text style={[styles.ringSub, { color: theme.textMuted }]}>{sublabel}</Text>
        ) : null}
      </View>
    </View>
  );
}

export function TactilePressable({
  children,
  style,
  ...props
}: Omit<PressableProps, 'style'> & {
  style?: ViewStyle | ((state: { pressed: boolean; hovered?: boolean }) => ViewStyle[]);
}) {
  return (
    <Pressable
      {...props}
      style={(state) => {
        const resolved = typeof style === 'function' ? style(state) : style ? [style] : [];
        return [
          ...(Array.isArray(resolved) ? resolved : [resolved]),
          Platform.OS === 'web'
            ? ({
                transition: 'transform 150ms cubic-bezier(0.22,1,0.36,1), box-shadow 180ms ease, opacity 150ms ease',
                transform: state.pressed ? 'scale(0.985)' : 'scale(1)',
              } as unknown as object)
            : state.pressed
              ? { transform: [{ scale: 0.985 }], opacity: 0.94 }
              : undefined,
        ];
      }}
    >
      {children}
    </Pressable>
  );
}

export function SkeletonBlock({ height = 18, width = '100%' }: { height?: number; width?: number | `${number}%` }) {
  const { theme } = useTheme();
  const pulse = useRef(new Animated.Value(0.45)).current;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.85, duration: 750, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(pulse, { toValue: 0.45, duration: 750, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduced]);

  return (
    <Animated.View
      style={{
        height,
        width,
        borderRadius: 10,
        backgroundColor: theme.isDark ? '#252C3B' : '#E8ECF2',
        opacity: pulse,
      }}
    />
  );
}

const styles = StyleSheet.create({
  ringOuter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringValue: {
    fontFamily: fontFamilies.display,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  ringSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 10,
    fontWeight: '500',
    marginTop: -1,
  },
});
