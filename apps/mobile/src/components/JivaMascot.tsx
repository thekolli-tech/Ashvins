import { useEffect, useRef } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { useTheme } from '../services/theme-context';

export type JivaMood =
  | 'happy'
  | 'excited'
  | 'thinking'
  | 'worried'
  | 'winking'
  | 'surprised'
  | 'calm'
  | 'cheerful'
  | 'reassuring';

const JIVA_SPRITES: Record<JivaMood, ImageSourcePropType> = {
  happy: require('../../assets/jiva/happy.png'),
  excited: require('../../assets/jiva/excited.png'),
  thinking: require('../../assets/jiva/thinking.png'),
  worried: require('../../assets/jiva/worried.png'),
  winking: require('../../assets/jiva/winking.png'),
  surprised: require('../../assets/jiva/surprised.png'),
  calm: require('../../assets/jiva/calm.png'),
  cheerful: require('../../assets/jiva/cheerful.png'),
  reassuring: require('../../assets/jiva/reassuring.png'),
};

export const JIVA_MOODS: JivaMood[] = [
  'happy',
  'excited',
  'thinking',
  'worried',
  'winking',
  'surprised',
  'calm',
  'cheerful',
  'reassuring',
];

interface JivaMascotProps {
  mood?: JivaMood;
  size?: number;
  label?: string;
  onPress?: () => void;
  float?: boolean;
}

export function JivaMascot({
  mood = 'happy',
  size = 76,
  label,
  onPress,
  float = true,
}: JivaMascotProps) {
  const { theme } = useTheme();
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!float) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: -5,
          duration: 1800,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, float]);

  const inner = (
    <Animated.View style={[styles.wrap, { transform: [{ translateY: bob }] }]}>
      <Image
        source={JIVA_SPRITES[mood]}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityLabel={`Jiva assistant feeling ${mood}`}
      />
      {label ? (
        <View
          style={[
            styles.bubble,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.bubbleText, { color: theme.text }]}>{label}</Text>
        </View>
      ) : null}
    </Animated.View>
  );

  if (!onPress) return inner;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Meet Jiva (${mood})`}
      onPress={onPress}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      {inner}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEFF3',
    shadowColor: '#0F1115',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  bubbleText: {
    fontFamily: fontFamilies.display,
    fontSize: 11.5,
    fontWeight: '600',
    color: brandColors.obsidian,
  },
  pressed: {
    opacity: 0.88,
  },
});
