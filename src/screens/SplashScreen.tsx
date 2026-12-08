import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { COLORS } from '@/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const HOUSE_PERIMETER = 120;

export function InteractiveSplashScreen({
  readyToExit,
  onFinish,
}: {
  readyToExit: boolean;
  onFinish: () => void;
}) {
  const pulseScale = useSharedValue(0.88);
  const pulseOpacity = useSharedValue(0.35);
  const strokeOffset = useSharedValue(HOUSE_PERIMETER);
  const markScale = useSharedValue(0.2);
  const markOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(16);
  const textOpacity = useSharedValue(0);

  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.12, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.92, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    pulseOpacity.value = withRepeat(
      withSequence(withTiming(0.6, { duration: 1100 }), withTiming(0.25, { duration: 1100 })),
      -1,
      true,
    );

    strokeOffset.value = withTiming(0, { duration: 550, easing: Easing.out(Easing.cubic) });

    markOpacity.value = withDelay(380, withTiming(1, { duration: 240 }));
    markScale.value = withDelay(
      380,
      withSpring(1, { damping: 10, stiffness: 150 }, (finished) => {
        if (finished) {
          // Haptic feedback triggered via JS thread below
        }
      }),
    );

    const hapticTimer = setTimeout(() => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }, 450);

    textOpacity.value = withDelay(720, withTiming(1, { duration: 380 }));
    textTranslateY.value = withDelay(720, withTiming(0, { duration: 380, easing: Easing.out(Easing.cubic) }));

    return () => clearTimeout(hapticTimer);
  }, [markOpacity, markScale, pulseOpacity, pulseScale, strokeOffset, textOpacity, textTranslateY]);

  useEffect(() => {
    if (!readyToExit) return;
    const exitTimer = setTimeout(() => {
      onFinish();
    }, 1250);
    return () => clearTimeout(exitTimer);
  }, [readyToExit, onFinish]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  const houseProps = useAnimatedProps(() => ({
    strokeDashoffset: strokeOffset.value,
  }));

  const markStyle = useAnimatedStyle(() => ({
    opacity: markOpacity.value,
    transform: [{ scale: markScale.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  return (
    <Pressable
      style={styles.container}
      onPress={() => {
        if (readyToExit) onFinish();
      }}
    >
      <View style={styles.center}>
        <Animated.View style={[styles.glow, pulseStyle]} />

        <View style={styles.logoWrap}>
          <Svg width={92} height={92} viewBox="0 0 40 40" fill="none">
            <AnimatedPath
              d="M6 18.5L20 7L34 18.5V32C34 33.6569 32.6569 35 31 35H9C7.34315 35 6 33.6569 6 32V18.5Z"
              stroke={COLORS.ink}
              strokeWidth={2.5}
              strokeLinejoin="round"
              fill={COLORS.card}
              strokeDasharray={HOUSE_PERIMETER}
              animatedProps={houseProps}
            />
          </Svg>
          <Animated.View style={[styles.markOverlay, markStyle]}>
            <Svg width={92} height={92} viewBox="0 0 40 40" fill="none">
              <Path
                d="M20.2 14.5C17.8 18.1 15.5 21.1 15.5 24.4C15.5 27.2 17.6 29.4 20.3 29.4C23.1 29.4 25.1 27.3 25.1 24.4C25.1 21.8 23.4 19.6 21.9 17.8C21.4 19.4 20.6 20.2 19.8 20.2C20.6 18.4 20.7 16.4 20.2 14.5Z"
                fill={COLORS.brand}
              />
            </Svg>
          </Animated.View>
        </View>

        <Animated.View style={[styles.textWrap, textStyle]}>
          <Text style={styles.wordmark}>
            Field<Text style={styles.wordmarkAccent}>o</Text>
          </Text>
          <Text style={styles.tagline}>Field operations, simplified</Text>
        </Animated.View>
      </View>

      <Text style={styles.hint}>{readyToExit ? 'Tap anywhere to continue' : 'Restoring workspace...'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.warmSurface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: COLORS.warmBorder,
  },
  logoWrap: {
    width: 92,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    marginTop: 18,
    alignItems: 'center',
  },
  wordmark: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: COLORS.ink,
  },
  wordmarkAccent: {
    color: COLORS.brand,
  },
  tagline: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.inkSecondary,
  },
  hint: {
    position: 'absolute',
    bottom: 42,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.brandPressed,
  },
});
