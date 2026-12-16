import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ActionButton, AppText, BackNavigationButton, ClockMascot, Divider, ScreenShell, SurfaceCard, TextField, useAppColors } from '@/components/ui';
import { useAppStore } from '@/store/app-store';
import { getWorkScheduleForDate } from '@/utils/work-schedules';
import { useHydrationStore } from '@/store/hydration-store';
import { getBahiaDate } from '@/utils/work-time';
import { currentStreak, goalFromWeight, hydrationMessage, isHydrationLate, lastHydrationDate, nextCivilDate, progressForDate, totalForDate } from '@/utils/hydration';
import { cancelHydrationReminders, scheduleHydrationReminders, scheduleHydrationTest } from '@/services/hydration-reminders';

const TIPS = [
  'Deixe uma garrafinha visível para lembrar dos goles.', 'Beber aos poucos costuma ser mais confortável.', 'Água também combina com uma pausa curta.', 'Leve seu copo para a próxima reunião.', 'Um alarme gentil pode ajudar a criar o hábito.', 'Observe a cor da urina como uma pista simples de hidratação.', 'Comece o dia com alguns goles de água.', 'Depois de se movimentar, lembre de repor líquidos.', 'Um copo perto do computador facilita a escolha.', 'Hidrate-se antes de sentir muita sede.', 'Água gelada ou em temperatura ambiente: escolha o que funciona.', 'Faça do seu copo um companheiro de trabalho.', 'Pequenas pausas cuidam do corpo e da atenção.', 'Se o dia estiver quente, ofereça mais goles ao corpo.', 'Uma garrafinha marcada ajuda a visualizar o progresso.', 'Não precisa compensar tudo de uma vez: retome com calma.', 'Combine água com a troca de tarefa.', 'Seu ritmo é mais importante que a pressa.', 'Celebre cada registro, mesmo os pequenos.', 'O mascote torce por uma sequência leve e possível.',
];

function civilDays(today: string): string[] { const values: string[] = []; let date = today; for (let index = 6; index >= 0; index -= 1) { let cursor = today; for (let step = 0; step < index; step += 1) { const value = new Date(`${cursor}T12:00:00Z`); value.setUTCDate(value.getUTCDate() - 1); cursor = value.toISOString().slice(0, 10); } values.push(cursor); } return values; }

function Cup({ progress, color }: { progress: number; color: string }) {
  const level = 92 - progress * 66;
  return <Svg width={132} height={150} viewBox="0 0 132 150"><Path d="M31 18h70l-7 108c-.5 7-6 12-13 12H51c-7 0-12-5-13-12L31 18Z" fill="#EAF9FF" stroke={color} strokeWidth="4" /><Path d={`M39 ${level}h54l-3 46c-.5 5-4 8-9 8H51c-5 0-8-3-9-8l-3-46Z`} fill="#45C4D8" opacity=".85" /><Path d="M25 18h82" stroke={color} strokeWidth="6" strokeLinecap="round" /><Path d="M50 8c-4-8 7-10 3-18M73 8c-4-8 7-10 3-18" stroke="#87DCE8" strokeWidth="3" strokeLinecap="round" /></Svg>;
}

export default function HydrationScreen() {
  const colors = useAppColors();
  const router = useRouter();
  const session = useAppStore((state) => state.session);
  const profile = useAppStore((state) => state.profile);
  const store = useHydrationStore();
  const [now, setNow] = useState(() => new Date());
  const today = getBahiaDate(now);
  const [other, setOther] = useState('');
  const [snack, setSnack] = useState('');
  const [selectedChartDate, setSelectedChartDate] = useState(today);
  const [weight, setWeight] = useState(store.settings.weightKg ? String(store.settings.weightKg) : '');
  const [start, setStart] = useState(store.settings.startTime);
  const [end, setEnd] = useState(store.settings.endTime);
  const appliedSchedule = useRef(false);
  const level = useSharedValue(0);
  const animatedLevel = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.98 + level.value * 0.02 }] }));
  const days = useMemo(() => civilDays(today), [today]);
  const total = totalForDate(store.entries, today);
  const progress = progressForDate(store.entries, today, store.settings.goalMl);
  const streak = currentStreak(store.entries, store.settings.goalMl, today);
  const late = isHydrationLate(store.entries, today, now, store.settings) && store.settings.enabled;
  const tip = TIPS[(Number(today.replaceAll('-', '')) || 0) % TIPS.length];

  useEffect(() => { level.value = withTiming(progress, { duration: 420 }); }, [level, progress]);
  useEffect(() => { if (session?.user.id) void store.load(session.user.id); }, [session?.user.id]);
  useEffect(() => {
    if (!session?.user.id || store.loadedUserId !== session.user.id || appliedSchedule.current || store.entries.length > 0) return;
    const userId = session.user.id;
    const schedule = getWorkScheduleForDate(profile?.preferencias_alerta, today, profile?.almoco_minutos ?? 60);
    appliedSchedule.current = true;
    if (store.settings.startTime === '08:00' && store.settings.endTime === '17:24') void updateSettingsFromSchedule();
    async function updateSettingsFromSchedule() {
      await store.updateSettings(userId, { startTime: schedule.start_time, endTime: schedule.end_time, lunchMinutes: schedule.lunch_minutes, workDays: schedule.work_days });
    }
  }, [profile, session?.user.id, store.loadedUserId, store.entries.length, store.settings.startTime, store.settings.endTime, today]);
  useEffect(() => { setWeight(store.settings.weightKg ? String(store.settings.weightKg) : ''); setStart(store.settings.startTime); setEnd(store.settings.endTime); }, [store.settings.startTime, store.settings.endTime, store.settings.weightKg]);
  useFocusEffect(useCallback(() => { setNow(new Date()); return undefined; }, []));
  useEffect(() => {
    if (!session?.user.id || store.loadedUserId !== session.user.id) return;
    if (total >= store.settings.goalMl) void cancelHydrationReminders();
    else void scheduleHydrationReminders({ userId: session.user.id, settings: store.settings, lastDate: lastHydrationDate(store.entries, today), now });
  }, [session?.user.id, store.loadedUserId, store.settings, store.entries.length, today]);

  const add = async (amount: number) => { if (!session?.user.id) return; await store.record(session.user.id, amount); setSnack(`+${amount} ml registrados`); setTimeout(() => setSnack(''), 5000); };
  const update = async (settings: Parameters<typeof store.updateSettings>[1]) => { if (session?.user.id) await store.updateSettings(session.user.id, settings); };
  const setGoal = (goalMl: number) => void update({ goalMl });
  const useWeight = () => { const value = Number(weight.replace(',', '.')); if (value >= 30 && value <= 200) void update({ weightKg: value, goalMl: goalFromWeight(value) }); };
  const testReminder = async () => { if (Platform.OS === 'web') return; Alert.alert('Lembretes locais', 'Vamos enviar um lembrete de teste em 5 segundos.', [{ text: 'Agora não', style: 'cancel' }, { text: 'Ativar', onPress: () => void scheduleHydrationTest() }]); };
  const points = days.map((date, index) => ({ date, value: Math.min(1, totalForDate(store.entries, date) / store.settings.goalMl), x: 12 + index * 43, y: 94 - Math.min(1, totalForDate(store.entries, date) / store.settings.goalMl) * 70 }));
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const lastEntry = [...store.entries].filter((entry) => entry.date === today).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
  const undo = async () => { if (!session?.user.id || !lastEntry) return; await store.remove(session.user.id, lastEntry.id); setSnack('Último registro desfeito'); setTimeout(() => setSnack(''), 5000); };

  return <ScreenShell edges={['top', 'left', 'right', 'bottom']} contentStyle={{ paddingBottom: 40 }}>
    <BackNavigationButton label="Voltar" onPress={() => router.back()} />
    <View style={styles.heading}><View style={{ flex: 1 }}><AppText variant="tiny" color={colors.deepTeal}>CUIDADO EM PEQUENOS GOLES</AppText><AppText variant="title">Amigos da água</AppText></View><ClockMascot size={64} worried={late} /></View>
    {late ? <SurfaceCard tone="soft" style={styles.mascotBubble}><ClockMascot size={46} worried /><AppText variant="small" style={{ flex: 1 }}>{hydrationMessage(lastHydrationDate(store.entries, today), today, 2)}</AppText><ActionButton title="+200 ml" onPress={() => void add(200)} style={{ minHeight: 42, paddingHorizontal: 13 }} /></SurfaceCard> : null}
    <SurfaceCard style={styles.hero}><Animated.View style={animatedLevel}><Cup progress={progress} color={colors.deepTeal} /></Animated.View><AppText variant="hero" color={colors.deepTeal}>{Math.round(progress * 100)}%</AppText><AppText variant="subtitle">{total} / {store.settings.goalMl} ml</AppText><AppText variant="small" color={colors.muted}>{total >= store.settings.goalMl ? 'Meta batida! Que conquista gostosa.' : `Faltam ${Math.max(0, store.settings.goalMl - total)} ml para a meta.`}</AppText></SurfaceCard>
    <SurfaceCard><AppText variant="subtitle">Registrar água</AppText><View style={styles.quickRow}>{[150, 200, 300, 500].map((amount) => <ActionButton key={amount} title={`+${amount}`} onPress={() => void add(amount)} style={styles.quickButton} />)}</View><View style={styles.otherRow}><TextInput value={other} onChangeText={setOther} placeholder="Outro valor" placeholderTextColor={colors.muted} keyboardType="numeric" style={[styles.otherInput, { color: colors.foreground, borderColor: colors.border }]} /><ActionButton title="Adicionar ml" variant="secondary" onPress={() => { const amount = Number(other); if (amount >= 1 && amount <= 1500) { setOther(''); void add(amount); } }} style={{ minHeight: 48 }} /></View>{lastEntry ? <Pressable onPress={() => void undo()}><AppText variant="small" color={colors.deepTeal} style={{ textAlign: 'center', fontWeight: '700' }}>Desfazer último</AppText></Pressable> : null}</SurfaceCard>
    <SurfaceCard><AppText variant="subtitle">Meta diária</AppText><AppText variant="small" color={colors.muted}>Escolha uma meta entre 1000 e 5000 ml.</AppText><View style={styles.quickRow}>{[1500, 2000, 2500, 3000].map((goal) => <ActionButton key={goal} title={`${goal / 1000} L`} variant={store.settings.goalMl === goal ? 'primary' : 'outline'} onPress={() => setGoal(goal)} style={styles.quickButton} />)}</View><View style={styles.otherRow}><TextField value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="Peso (kg)" style={{ flex: 1 }} /><ActionButton title="35 ml/kg" variant="secondary" onPress={useWeight} style={{ minHeight: 48 }} /></View></SurfaceCard>
    <SurfaceCard><AppText variant="subtitle">Registros de hoje</AppText>{store.entries.filter((entry) => entry.date === today).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)).map((entry) => <View key={entry.id} style={styles.entryRow}><AppText variant="body">{new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(entry.recordedAt))}</AppText><AppText variant="body" style={{ flex: 1, textAlign: 'right' }}>+{entry.amountMl} ml</AppText><Pressable onPress={() => session?.user.id && void store.remove(session.user.id, entry.id)}><AppText variant="small" color={colors.error}>Apagar</AppText></Pressable></View>)}</SurfaceCard>
    <SurfaceCard><AppText variant="subtitle">Últimos 7 dias</AppText><Svg width="100%" height={125} viewBox="0 0 270 115"><Line x1="12" y1="24" x2="258" y2="24" stroke={colors.muted} strokeDasharray="5 5" /><Line x1="12" y1="94" x2="258" y2="94" stroke={colors.border} /><Path d={`M${line}`} fill="none" stroke={colors.teal} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />{points.map((point) => <Circle key={point.date} cx={point.x} cy={point.y} r={point.date === today ? 6 : 4} fill={point.date === selectedChartDate ? colors.yellow : colors.teal} onPress={() => setSelectedChartDate(point.date)} />)}</Svg><AppText variant="small" color={colors.muted}>{selectedChartDate}: {totalForDate(store.entries, selectedChartDate)} ml</AppText></SurfaceCard>
    <SurfaceCard tone="soft"><AppText variant="subtitle">Sequência e medalhas</AppText><AppText variant="body">{streak} {streak === 1 ? 'dia' : 'dias'} batendo a meta</AppText><View style={styles.medals}>{[['primeira-gota', 'Primeira gota'], ['meta-dia', 'Meta do dia'], ['tres-dias', '3 dias seguidos'], ['sete-dias', '7 dias seguidos'], ['semana-perfeita', 'Semana perfeita']].map(([id, label]) => <View key={id} style={[styles.medal, { opacity: store.medals.includes(id) ? 1 : .35, borderColor: colors.border }]}><AppText variant="tiny">{store.medals.includes(id) ? '●' : '○'} {label}</AppText></View>)}</View></SurfaceCard>
    <SurfaceCard><AppText variant="subtitle">Dica do dia</AppText><AppText variant="body">{tip}</AppText></SurfaceCard>
    {Platform.OS === 'web' ? <SurfaceCard tone="soft"><AppText variant="subtitle">Lembretes</AppText><AppText variant="small" color={colors.muted}>Lembretes disponíveis no app Android.</AppText></SurfaceCard> : <SurfaceCard><View style={styles.settingHeader}><View style={{ flex: 1 }}><AppText variant="subtitle">Lembretes</AppText><AppText variant="small" color={colors.muted}>Lembretes locais, sem rede.</AppText></View><Switch value={store.settings.enabled} onValueChange={(enabled) => { if (enabled) Alert.alert('Lembretes de hidratação', 'Vamos pedir permissão para enviar lembretes suaves de água.', [{ text: 'Agora não', style: 'cancel' }, { text: 'Ativar', onPress: () => void update({ enabled: true }) }]); else void update({ enabled: false }); }} /></View>{store.settings.enabled ? <><View style={styles.quickRow}>{([[60, '1h'], [90, '1h30'], [120, '2h'], [180, '3h']] as const).map(([minutes, label]) => <ActionButton key={minutes} title={label} variant={store.settings.intervalMinutes === minutes ? 'primary' : 'outline'} onPress={() => void update({ intervalMinutes: minutes })} style={styles.quickButton} />)}</View><View style={styles.otherRow}><TextField label="Início" value={start} onChangeText={setStart} onBlur={() => void update({ startTime: start })} style={{ flex: 1 }} /><TextField label="Fim" value={end} onChangeText={setEnd} onBlur={() => void update({ endTime: end })} style={{ flex: 1 }} /></View><View style={styles.quickRow}>{(['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const).map((label, day) => <ActionButton key={`${day}-${label}`} title={label} variant={store.settings.workDays.includes(day) ? 'primary' : 'outline'} onPress={() => void update({ workDays: store.settings.workDays.includes(day) ? store.settings.workDays.filter((item) => item !== day) : [...store.settings.workDays, day].sort() })} style={{ minWidth: 38, minHeight: 42, paddingHorizontal: 8 }} />)}</View><View style={styles.settingHeader}><AppText variant="small" style={{ flex: 1 }}>Não avisar no almoço</AppText><Switch value={store.settings.avoidLunch} onValueChange={(avoidLunch) => void update({ avoidLunch })} /></View><ActionButton title="Testar lembrete agora" variant="secondary" onPress={testReminder} /></> : null}</SurfaceCard>}
    <View style={styles.lockedRow}><SurfaceCard style={styles.locked}><AppText variant="subtitle">Convide colegas</AppText><AppText variant="small" color={colors.muted}>Em breve</AppText></SurfaceCard><SurfaceCard style={styles.locked}><AppText variant="subtitle">Ranking da água</AppText><AppText variant="small" color={colors.muted}>Em breve</AppText></SurfaceCard></View>
    {snack ? <View style={[styles.snack, { backgroundColor: colors.deepTeal }]}><AppText variant="small" color="#FFF">{snack}</AppText></View> : null}
  </ScreenShell>;
}

const styles = StyleSheet.create({ heading: { flexDirection: 'row', alignItems: 'center', gap: 12 }, hero: { alignItems: 'center', paddingVertical: 20, backgroundColor: '#EAF9FF' }, mascotBubble: { flexDirection: 'row', alignItems: 'center', gap: 8 }, quickRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' }, quickButton: { minHeight: 46, flex: 1, minWidth: 68, paddingHorizontal: 10 }, otherRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 }, otherInput: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, fontSize: 15 }, entryRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#DDE9E5', gap: 10 }, medals: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, medal: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 }, settingHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 }, lockedRow: { flexDirection: 'row', gap: 10 }, locked: { flex: 1, opacity: .65, padding: 14 }, snack: { position: 'absolute', left: 20, right: 20, bottom: 20, borderRadius: 14, padding: 13, alignItems: 'center' } });
