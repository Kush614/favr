import { useEffect } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { colors } from '@/lib/theme';

const PINKS = [colors.accent, colors.ok, colors.soft, colors.card, colors.ink];
const { width: W, height: H } = Dimensions.get('window');

function Piece({ i }: { i: number }) {
  const t = useSharedValue(0);
  const x0 = Math.random() * W;
  const drift = (Math.random() - 0.5) * 160;
  const spin = (Math.random() - 0.5) * 1080;
  const size = 8 + Math.random() * 8;
  useEffect(() => {
    t.value = withDelay(i * 12, withTiming(1, { duration: 1800 + Math.random() * 900, easing: Easing.out(Easing.quad) }));
  }, [i, t]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value * 0.6,
    transform: [
      { translateX: x0 + drift * t.value },
      { translateY: -40 + (H + 80) * t.value },
      { rotate: `${spin * t.value}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[styles.piece, { width: size, height: size * 1.6, backgroundColor: PINKS[i % PINKS.length] }, style]}
    />
  );
}

/** Pink confetti burst. Mount it with a new `key` to replay. */
export function Confetti() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 60 }, (_, i) => (
        <Piece key={i} i={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ piece: { position: 'absolute', top: 0, left: 0, borderRadius: 3 } });
