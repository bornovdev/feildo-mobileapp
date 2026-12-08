import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { COLORS } from '@/theme/tokens';

interface FieldoLogoProps {
  size?: number;
  showWordmark?: boolean;
  wordmarkSize?: number;
}

export function FieldoLogo({ size = 38, showWordmark = true, wordmarkSize = 22 }: FieldoLogoProps) {
  return (
    <View style={styles.row}>
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <Path
          d="M6 18.5L20 7L34 18.5V32C34 33.6569 32.6569 35 31 35H9C7.34315 35 6 33.6569 6 32V18.5Z"
          stroke={COLORS.ink}
          strokeWidth={2.6}
          strokeLinejoin="round"
          fill={COLORS.card}
        />
        <Path
          d="M20.2 14.5C17.8 18.1 15.5 21.1 15.5 24.4C15.5 27.2 17.6 29.4 20.3 29.4C23.1 29.4 25.1 27.3 25.1 24.4C25.1 21.8 23.4 19.6 21.9 17.8C21.4 19.4 20.6 20.2 19.8 20.2C20.6 18.4 20.7 16.4 20.2 14.5Z"
          fill={COLORS.brand}
        />
      </Svg>
      {showWordmark && (
        <Text style={[styles.wordmark, { fontSize: wordmarkSize }]}>
          Field<Text style={styles.wordmarkAccent}>o</Text>
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wordmark: {
    fontWeight: '800',
    letterSpacing: -0.5,
    color: COLORS.ink,
  },
  wordmarkAccent: {
    color: COLORS.brand,
  },
});
