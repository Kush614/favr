import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, type } from '@/lib/theme';

/** Pink full-screen container. `footer` is pinned at the bottom, in thumb reach. */
export function Screen({
  title,
  back,
  children,
  footer,
  scroll = true,
  right,
}: {
  title?: string;
  back?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  right?: ReactNode;
}) {
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.scroll, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {(title || back || right) && (
          <View style={styles.header}>
            {back && (
              <Pressable
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
                hitSlop={12}
                style={styles.back}
                accessibilityLabel="Back">
                <Text style={styles.backText}>‹</Text>
              </Pressable>
            )}
            {title && <Text style={styles.title} numberOfLines={1}>{title}</Text>}
            <View style={{ flex: 1 }} />
            {right}
          </View>
        )}
        {body}
        {footer && <View style={styles.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
  small,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  small?: boolean;
}) {
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: primary ? colors.accent : colors.soft },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { transform: [{ scale: 0.97 }] },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={primary ? colors.card : colors.ink} />
      ) : (
        <Text style={[styles.buttonText, small && { fontSize: 15 }, { color: primary ? colors.card : colors.ink }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.ink + '80'} {...props} style={[styles.input, props.style]} />;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Body({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[type.body, style]}>{children}</Text>;
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && { backgroundColor: colors.accent }]}>
      <Text style={[styles.chipText, active && { color: colors.card }]}>{label}</Text>
    </Pressable>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.ink} />
      <Text style={[type.body, { marginTop: 12 }]}>{label}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card style={{ alignItems: 'center', gap: 12 }}>
      <Text style={{ fontSize: 32 }}>🙈</Text>
      <Text style={[type.body, { textAlign: 'center' }]}>{message}</Text>
      {onRetry && <Button label="Try again" variant="secondary" onPress={onRetry} small />}
    </Card>
  );
}

export function Empty({ emoji, text }: { emoji: string; text: string }) {
  return (
    <Card style={{ alignItems: 'center', gap: 8, backgroundColor: colors.soft }}>
      <Text style={{ fontSize: 32 }}>{emoji}</Text>
      <Text style={[type.body, { textAlign: 'center' }]}>{text}</Text>
    </Card>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text style={styles.formError}>{message}</Text>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4, gap: 8 },
  back: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 30, lineHeight: 32, color: colors.ink, fontWeight: '600' },
  title: { ...type.title, flexShrink: 1 },
  scroll: { padding: 20, gap: 16 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8, gap: 10 },
  button: { borderRadius: radius.pill, paddingVertical: 18, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
  buttonSmall: { paddingVertical: 10, paddingHorizontal: 16 },
  buttonText: { fontSize: 18, fontWeight: '700' },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 20 },
  input: {
    backgroundColor: colors.soft,
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    paddingVertical: 14,
    fontSize: 17,
    color: colors.ink,
  },
  label: { ...type.small, fontWeight: '600' },
  chip: { backgroundColor: colors.soft, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 10 },
  chipText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  formError: { ...type.small, color: colors.accent, fontWeight: '600' },
});
