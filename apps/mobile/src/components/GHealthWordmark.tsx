import { StyleSheet, Text } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';

export function GHealthWordmark({
  size = 28,
  darkSurface = true,
}: {
  size?: number;
  darkSurface?: boolean;
}) {
  return (
    <Text
      accessibilityLabel="GHEALTH"
      style={[
        styles.word,
        {
          fontSize: size,
          letterSpacing: size * -0.025,
          color: darkSurface ? '#FFFFFF' : brandColors.obsidian,
        },
      ]}
    >
      GHEALTH
    </Text>
  );
}

const styles = StyleSheet.create({
  word: {
    fontFamily: fontFamilies.display,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
});
