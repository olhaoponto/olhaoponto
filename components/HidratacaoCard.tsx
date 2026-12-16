import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { ActionButton, AppText, ClockMascot, SurfaceCard, useAppColors } from './ui';
import { ConfettiBurst } from './ConfettiBurst';
import { useAppStore } from '../store/app-store';
import { useHydrationStore } from '../store/hydration-store';
import { getBahiaDate } from '../utils/work-time';
import { isHydrationLate, lastHydrationDate, progressForDate, totalForDate, hydrationMessage } from '../utils/hydration';
import { cancelHydrationReminders, scheduleHydrationReminders } from '../services/hydration-reminders';

const celebratedDates = new Set<string>();

export function HidratacaoCard() {
  const colors = useAppColors();
  const router = useRouter();
  const session = useAppStore((state) => state.session);
  const entries = useHydrationStore((state) => state.entries);
  const settings = useHydrationStore((state) => state.settings);
  const dismissedMascotDate = useHydrationStore((state) => state.dismissedMascotDate);
  const loadedUserId = useHydrationStore((state) => state.loadedUserId);
  const load = useHydrationStore((state) => state.load);
  const record = useHydrationStore((state) => state.record);
  const dismissMascot = useHydrationStore((state) => state.dismissMascot);
  const [now] = useState(() => new Date());
  const date = getBahiaDate(now);
  const total = totalForDate(entries, date);
  const progress = progressForDate(entries, date, settings.goalMl);
  const late = isHydrationLate(entries, date, now, settings) && settings.enabled;
  const celebrated = total >= settings.goalMl && !celebratedDates.has(date);
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const initialized = useRef(false);

  useEffect(() => { if (session?.user.id && loadedUserId !== session.user.id) void load(session.user.id); }, [load, loadedUserId, session?.user.id]);
  useEffect(() => {
    if (!session?.user.id || loadedUserId !== session.user.id) return;
    if (total >= settings.goalMl) void cancelHydrationReminders();
    else void scheduleHydrationReminders({ userId: session.user.id, settings, lastDate: lastHydrationDate(entries, date), now });
  }, [date, entries.length, loadedUserId, now, session?.user.id, settings]);
  useEffect(() => { if (celebrated) celebratedDates.add(date); }, [celebrated, date]);
  useEffect(() => { if (!initialized.current) { initialized.current = true; return; } scale.value = withSpring(1.04, { damping: 9 }, () => { scale.value = withSpring(1); }); }, [total, scale]);

  const register = async () => { if (!session?.user.id) return; await record(session.user.id, 200); };
  const remaining = Math.max(0, settings.goalMl - total);
  const message = hydrationMessage(lastHydrationDate(entries, date), date, 2);
  return (
    <Animated.View style={animatedStyle}>
      <Pressable onPress={() => router.push('/hidratacao' as never)} accessibilityRole="button" accessibilityLabel="Abrir Amigos da água">
        <SurfaceCard style={{ backgroundColor: colors.card, overflow: 'hidden' }}>
          <ConfettiBurst visible={celebrated} />
          <View style={styles.row}><ClockMascot size={54} worried={late} /><View style={{ flex: 1, gap: 3 }}><AppText variant="subtitle">Amigos da água</AppText><AppText variant="small" color={colors.muted}>{total} / {settings.goalMl} ml · {remaining > 0 ? `faltam ${remaining} ml` : 'Meta batida!'}</AppText></View><AppText variant="title" color={colors.deepTeal}>{Math.round(progress * 100)}%</AppText></View>
          <View style={[styles.track, { backgroundColor: `${colors.teal}22` }]}><View style={[styles.fill, { width: `${Math.round(progress * 100)}%`, backgroundColor: colors.teal }]} /></View>
          {late && dismissedMascotDate !== date ? <View style={styles.bubble}><AppText variant="small" style={{ flex: 1 }}>{message}</AppText><Pressable onPress={() => void dismissMascot(session?.user.id ?? '', date)} accessibilityLabel="Dispensar aviso"><AppText variant="tiny" color={colors.muted}>×</AppText></Pressable></View> : null}
          <ActionButton title="+200 ml" onPress={register} style={{ minHeight: 50 }} accessibilityLabel="Registrar 200 mililitros de água" />
        </SurfaceCard>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, track: { height: 9, borderRadius: 8, overflow: 'hidden' }, fill: { height: '100%', borderRadius: 8 }, bubble: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 14, backgroundColor: '#24B3A214' } });
