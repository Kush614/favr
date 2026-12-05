import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, ZoomIn, useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { Confetti } from '@/components/confetti';
import { Button, ErrorState, Loading } from '@/components/ui';
import { getWrapped, type WrappedResponse, type WrappedSlide } from '@/lib/ai';
import { KINDS, OTHER, kindOf, wrappedStats } from '@/lib/insights';
import { useFavors, useGroup, useMembers } from '@/lib/queries';
import { colors, radius, type } from '@/lib/theme';

const SLIDE_MS = 6500;

function localSlides(s: ReturnType<typeof wrappedStats>): WrappedSlide[] {
  return [
    { emoji: '💗', kicker: 'Together', headline: `${s.confirmed_favors} kindnesses this year`, body: 'Every one of them remembered.' },
    s.mvp && { emoji: '🏆', kicker: 'Showed up most', headline: `${s.mvp.name}, ${s.mvp.favors_done} times`, body: 'The friend everyone can count on.' },
    s.most_loved_favor_type && { emoji: '✨', kicker: 'Most-loved favor', headline: s.most_loved_favor_type.type, body: 'Your group’s favourite way to help.' },
    s.sweetest_pair && { emoji: '💞', kicker: 'Sweetest pair', headline: `${s.sweetest_pair.helper} → ${s.sweetest_pair.helped}`, body: `${s.sweetest_pair.times} favors and counting.` },
    { emoji: '🌸', kicker: 'Here’s to you', headline: 'Keep showing up', body: 'Kindness looks good on all of you.' },
  ].filter(Boolean) as WrappedSlide[];
}

export default function Wrapped() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const group = useGroup(id);
  const members = useMembers(id);
  const favors = useFavors(id);
  const [data, setData] = useState<WrappedResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [sharing, setSharing] = useState(false);
  const shareRef = useRef<React.ComponentRef<typeof View>>(null);
  const progress = useSharedValue(0);

  const stats = useMemo(() => (members.data && favors.data ? wrappedStats(members.data, favors.data) : null), [members.data, favors.data]);

  const load = useCallback(async () => {
    if (!stats || !group.data) return;
    setError(null);
    try {
      const r = await getWrapped(group.data.name, stats);
      setData({ ...r, slides: r.slides.length >= 3 ? r.slides : localSlides(stats) });
    } catch (e) {
      // The story still works without the AI copy.
      setData({ title: `${group.data.name} Wrapped`, slides: localSlides(stats), cover_url: null, privacy: null });
      setError(e instanceof Error ? e.message : null);
    }
  }, [stats, group.data]);

  useEffect(() => {
    if (stats && group.data && !data) load();
  }, [stats, group.data, data, load]);

  const total = data ? data.slides.length + 2 : 0; // cover + slides + share card
  const go = useCallback((n: number) => {
    Haptics.selectionAsync();
    setI((cur) => Math.max(0, Math.min(total - 1, cur + n)));
  }, [total]);

  useEffect(() => {
    if (!data) return;
    progress.value = 0;
    progress.value = withTiming(1, { duration: SLIDE_MS, easing: Easing.linear });
    if (i >= total - 1) return;
    const t = setTimeout(() => setI((c) => Math.min(total - 1, c + 1)), SLIDE_MS);
    return () => clearTimeout(t);
  }, [i, data, total, progress]);

  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  async function share() {
    setSharing(true);
    try {
      const uri = await captureRef(shareRef as never, { format: 'png', quality: 1 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your Friendship Wrapped' });
    } catch {
      // user closed the sheet, or capture unavailable
    } finally {
      setSharing(false);
    }
  }

  if (members.isError || favors.isError) return <ErrorState message="Could not load the group." onRetry={() => { members.refetch(); favors.refetch(); }} />;
  if (!data || !stats)
    return (
      <View style={[styles.full, { justifyContent: 'center', alignItems: 'center' }]}>
        <Animated.Text entering={ZoomIn} style={{ fontSize: 72 }}>🎁</Animated.Text>
        <Loading label="Wrapping up your year of kindness…" />
      </View>
    );

  const slide = i >= 1 && i <= data.slides.length ? data.slides[i - 1] : null;
  const m = members.data ?? [];
  const emojiOf = (name?: string) => m.find((x) => x.display_name === name)?.avatar_emoji ?? '💗';

  // Graphic for each story slide, in the order the copy was written.
  function visual(n: number) {
    const ok = (favors.data ?? []).filter((f) => f.status === 'confirmed');
    if (n === 1)
      return <Animated.Text entering={ZoomIn.delay(250).springify()} style={styles.bigNumber}>{stats!.confirmed_favors}</Animated.Text>;
    if (n === 2) {
      const per = m.map((x) => ({ x, n: ok.filter((f) => f.doer_id === x.id).length })).filter((r) => r.n).sort((a, b) => b.n - a.n).slice(0, 4);
      const max = Math.max(1, ...per.map((r) => r.n));
      return (
        <View style={{ gap: 10, width: '100%' }}>
          {per.map((r, k) => (
            <Animated.View key={r.x.id} entering={FadeInDown.delay(300 + k * 150)} style={styles.barRow}>
              <Text style={{ fontSize: 28 }}>{r.x.avatar_emoji}</Text>
              <View style={styles.barTrack}><View style={[styles.barFill, { width: `${(r.n / max) * 100}%` }, k === 0 && { backgroundColor: colors.accent }]} /></View>
              <Text style={styles.barNum}>{r.n}</Text>
            </Animated.View>
          ))}
        </View>
      );
    }
    if (n === 3) {
      const counts = [...KINDS, OTHER].map((k) => ({ k, n: ok.filter((f) => kindOf(f.description).key === k.key).length })).filter((r) => r.n).sort((a, b) => b.n - a.n);
      return (
        <View style={styles.bubbles}>
          {counts.map((r, k) => (
            <Animated.View key={r.k.key} entering={ZoomIn.delay(250 + k * 160).springify()} style={[styles.bubble, { width: 70 + r.n * 16, height: 70 + r.n * 16 }]}>
              <Text style={{ fontSize: 26 + r.n * 2 }}>{r.k.emoji}</Text>
              <Text style={styles.bubbleText}>{r.n}</Text>
            </Animated.View>
          ))}
        </View>
      );
    }
    if (n === 4 && stats!.sweetest_pair)
      return (
        <View style={styles.pair}>
          <Animated.Text entering={FadeInDown.delay(200)} style={{ fontSize: 64 }}>{emojiOf(stats!.sweetest_pair.helper)}</Animated.Text>
          <Animated.Text entering={ZoomIn.delay(600).springify()} style={{ fontSize: 44 }}>💞</Animated.Text>
          <Animated.Text entering={FadeInUp.delay(400)} style={{ fontSize: 64 }}>{emojiOf(stats!.sweetest_pair.helped)}</Animated.Text>
        </View>
      );
    return (
      <View style={styles.pair}>
        {m.slice(0, 5).map((x, k) => (
          <Animated.Text key={x.id} entering={ZoomIn.delay(200 + k * 120).springify()} style={{ fontSize: 48 }}>{x.avatar_emoji}</Animated.Text>
        ))}
      </View>
    );
  }

  return (
    <View style={[styles.full, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
      {/* progress */}
      <View style={styles.progress}>
        {Array.from({ length: total }).map((_, k) => (
          <View key={k} style={styles.seg}>
            {k < i ? <View style={[styles.segFill, { width: '100%' }]} /> : k === i ? <Animated.View style={[styles.segFill, bar]} /> : null}
          </View>
        ))}
      </View>
      <View style={styles.topRow}>
        <Text style={[type.small, { fontWeight: '800' }]}>{data.title}</Text>
        <Pressable onPress={() => router.back()} hitSlop={16}><Text style={styles.close}>✕</Text></Pressable>
      </View>

      <View style={{ flex: 1 }}>
        {i === 0 && (
          <Animated.View key="cover" entering={FadeIn} style={styles.center}>
            {data.cover_url ? (
              <Animated.View entering={ZoomIn.springify()} style={styles.coverWrap}>
                <Image source={{ uri: data.cover_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
              </Animated.View>
            ) : (
              <Animated.Text entering={ZoomIn.springify()} style={{ fontSize: 110 }}>🎁</Animated.Text>
            )}
            <Animated.Text entering={FadeInDown.delay(300)} style={styles.headline}>{group.data?.name}</Animated.Text>
            <Animated.Text entering={FadeInDown.delay(500)} style={styles.kicker}>FRIENDSHIP WRAPPED</Animated.Text>
          </Animated.View>
        )}
        {slide && (
          <View key={`s${i}`} style={styles.center}>
            <Animated.Text entering={FadeInDown} style={styles.kicker}>{slide.kicker.toUpperCase()}</Animated.Text>
            <Animated.Text entering={ZoomIn.delay(100).springify()} style={{ fontSize: 56 }}>{slide.emoji}</Animated.Text>
            <View style={styles.visual}>{visual(i)}</View>
            <Animated.Text entering={FadeInDown.delay(250)} style={styles.headline}>{slide.headline}</Animated.Text>
            <Animated.Text entering={FadeInDown.delay(450)} style={styles.body}>{slide.body}</Animated.Text>
          </View>
        )}
        {i === total - 1 && (
          <Animated.View key="share" entering={FadeIn} style={[styles.center, { gap: 16 }]}>
            <View ref={shareRef} collapsable={false} style={styles.shareCard}>
              {data.cover_url && <Image source={{ uri: data.cover_url }} style={styles.shareImg} contentFit="cover" />}
              <Text style={styles.shareKicker}>FRIENDSHIP WRAPPED</Text>
              <Text style={styles.shareTitle}>{group.data?.name}</Text>
              <View style={styles.shareStats}>
                <Stat n={String(stats.confirmed_favors)} label="favors" />
                {stats.mvp && <Stat n={emojiOf(stats.mvp.name)} label={`MVP ${stats.mvp.name}`} />}
                {stats.most_loved_favor_type && <Stat n={[...KINDS, OTHER].find((k) => k.label === stats.most_loved_favor_type!.type)?.emoji ?? '💗'} label={`Top: ${stats.most_loved_favor_type.type}`} />}
              </View>
              <Text style={styles.shareFoot}>favr · remembering every kindness</Text>
            </View>
            <Confetti />
          </Animated.View>
        )}
        {/* tap zones */}
        {i < total - 1 && (
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <View style={styles.zones}>
              <Pressable style={{ flex: 1 }} onPress={() => go(-1)} />
              <Pressable style={{ flex: 2 }} onPress={() => go(1)} />
            </View>
          </View>
        )}
      </View>

      {i === total - 1 ? (
        <View style={{ gap: 10 }}>
          <Button label="📸 Share to Instagram Stories" onPress={share} loading={sharing} />
          <Button label="Watch again" variant="secondary" onPress={() => setI(0)} />
        </View>
      ) : (
        <Text style={[type.small, { textAlign: 'center' }]}>
          {data.privacy?.route === 'trustedrouter' ? '🔒 Written privately via NYTE TrustedRouter · ' : ''}
          {data.cover_url ? 'Art by Runware · ' : ''}tap to continue
        </Text>
      )}
      {error && null}
    </View>
  );
}

function Stat({ n, label }: { n: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statL} numberOfLines={2}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 20, gap: 10 },
  progress: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.soft, overflow: 'hidden' },
  segFill: { height: 4, backgroundColor: colors.ink },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  close: { fontSize: 22, color: colors.ink, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  coverWrap: { width: 250, height: 340, borderRadius: radius.card, overflow: 'hidden', borderWidth: 4, borderColor: colors.card, backgroundColor: colors.soft },
  kicker: { fontSize: 15, fontWeight: '900', letterSpacing: 3, color: colors.accent },
  headline: { fontSize: 34, fontWeight: '900', color: colors.ink, textAlign: 'center', lineHeight: 40 },
  body: { fontSize: 19, color: colors.ink, textAlign: 'center', lineHeight: 26, paddingHorizontal: 8 },
  visual: { width: '100%', alignItems: 'center', minHeight: 120, justifyContent: 'center' },
  bigNumber: { fontSize: 120, fontWeight: '900', color: colors.accent, lineHeight: 130 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barTrack: { flex: 1, height: 18, borderRadius: radius.pill, backgroundColor: colors.soft, overflow: 'hidden' },
  barFill: { height: 18, borderRadius: radius.pill, backgroundColor: colors.ok },
  barNum: { fontSize: 20, fontWeight: '900', color: colors.ink, width: 28, textAlign: 'right' },
  bubbles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 10 },
  bubble: { borderRadius: 999, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { fontSize: 16, fontWeight: '900', color: colors.accent },
  pair: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, flexWrap: 'wrap' },
  zones: { flex: 1, flexDirection: 'row' },
  shareCard: { width: 300, backgroundColor: colors.card, borderRadius: radius.card, padding: 18, gap: 8, alignItems: 'center', borderWidth: 4, borderColor: colors.accent },
  shareImg: { width: '100%', height: 180, borderRadius: 18 },
  shareKicker: { fontSize: 12, fontWeight: '900', letterSpacing: 3, color: colors.accent },
  shareTitle: { fontSize: 28, fontWeight: '900', color: colors.ink },
  shareStats: { flexDirection: 'row', gap: 8, width: '100%' },
  stat: { flex: 1, backgroundColor: colors.soft, borderRadius: 16, padding: 8, alignItems: 'center', gap: 2 },
  statN: { fontSize: 26, fontWeight: '900', color: colors.ink },
  statL: { fontSize: 12, color: colors.ink, textAlign: 'center', fontWeight: '600' },
  shareFoot: { fontSize: 12, color: colors.ink, fontWeight: '700' },
});
