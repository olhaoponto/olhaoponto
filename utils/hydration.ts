export type HydrationIntervalMinutes = 60 | 90 | 120 | 180;

export interface HydrationEntry {
  id: string;
  date: string;
  recordedAt: string;
  amountMl: number;
}

export interface HydrationSettings {
  enabled: boolean;
  goalMl: number;
  intervalMinutes: HydrationIntervalMinutes;
  startTime: string;
  endTime: string;
  avoidLunch: boolean;
  lunchStartTime: string;
  lunchMinutes: number;
  workDays: number[];
  weightKg?: number;
}

export interface HydrationState {
  entries: HydrationEntry[];
  settings: HydrationSettings;
  medals: string[];
  bestStreak: number;
  dismissedMascotDate?: string;
}

export const DEFAULT_HYDRATION_SETTINGS: HydrationSettings = {
  enabled: false,
  goalMl: 2000,
  intervalMinutes: 120,
  startTime: '08:00',
  endTime: '17:24',
  avoidLunch: true,
  lunchStartTime: '12:00',
  lunchMinutes: 60,
  workDays: [1, 2, 3, 4, 5],
};

const MESSAGE_VARIANTS = {
  recent: [
    'Hora de um golinho! O mascote tá torcendo por você.',
    'Um gole de cada vez. Seu copo agradece!',
    'Pausa rápida para hidratar? Você está indo bem.',
    'Seu próximo gole pode ser agora. Vamos juntos?',
  ],
  today: [
    'Ei, ainda não vi água por aqui hoje. Bora começar?',
    'O copo está esperando seu primeiro gole do dia.',
    'Que tal começar com alguns goles? Sem pressa, só cuidado.',
    'Um copinho de água combina com este momento.',
  ],
  oneDay: [
    'Sentimos sua falta! Um copinho de água e a gente retoma a sequência.',
    'Que bom ter você por aqui. Vamos recomeçar com água?',
    'Um dia de cada vez: um copo d’água já é um ótimo começo.',
    'O mascote guardou um lugar para seu próximo gole.',
  ],
  days: [
    'Faz uns dias que a gente não se fala... que tal voltar com um copo d’água?',
    'Vamos retomar com leveza? Um gole já conta.',
    'O importante é voltar quando puder. Começamos com água?',
    'Seu copo está pronto para uma nova sequência de cuidados.',
  ],
} as const;

const toMinutes = (value: string): number => {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
};

const fromMinutes = (minutes: number): string => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export function normalizeHydrationSettings(settings?: Partial<HydrationSettings> | null): HydrationSettings {
  const next = { ...DEFAULT_HYDRATION_SETTINGS, ...(settings ?? {}) };
  const goalMl = Number(next.goalMl);
  const interval = Number(next.intervalMinutes);
  return {
    ...next,
    goalMl: Number.isInteger(goalMl) ? Math.min(5000, Math.max(1000, goalMl)) : 2000,
    intervalMinutes: ([60, 90, 120, 180] as number[]).includes(interval) ? interval as HydrationIntervalMinutes : 120,
    startTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(next.startTime) ? next.startTime : '08:00',
    endTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(next.endTime) ? next.endTime : '17:24',
    lunchStartTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(next.lunchStartTime) ? next.lunchStartTime : '12:00',
    lunchMinutes: Number.isInteger(next.lunchMinutes) ? Math.max(0, Math.min(240, next.lunchMinutes)) : 60,
    workDays: Array.isArray(next.workDays) ? [...new Set(next.workDays.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))] : [1, 2, 3, 4, 5],
  };
}

export function goalFromWeight(weightKg: number): number { return Math.min(5000, Math.max(1000, Math.round(weightKg * 35 / 50) * 50)); }
export function totalForDate(entries: readonly HydrationEntry[], date: string): number { return entries.filter((entry) => entry.date === date).reduce((sum, entry) => sum + entry.amountMl, 0); }
export function progressForDate(entries: readonly HydrationEntry[], date: string, goalMl: number): number { return Math.min(1, totalForDate(entries, date) / Math.max(1, goalMl)); }
export function addHydrationEntry(entries: readonly HydrationEntry[], date: string, amountMl: number, recordedAt: string, id = `${date}-${recordedAt}-${amountMl}`): HydrationEntry[] {
  const amount = Math.round(amountMl);
  if (!Number.isInteger(amount) || amount < 1 || amount > 1500) return [...entries];
  return [...entries, { id, date, recordedAt, amountMl: amount }].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
}
export function removeHydrationEntry(entries: readonly HydrationEntry[], id: string): HydrationEntry[] { return entries.filter((entry) => entry.id !== id); }
export function pruneHydrationEntries(entries: readonly HydrationEntry[], today: string): HydrationEntry[] {
  const anchor = new Date(`${today}T12:00:00.000Z`).getTime();
  return entries.filter((entry) => { const time = new Date(`${entry.date}T12:00:00.000Z`).getTime(); return Number.isFinite(time) && anchor - time < 30 * 24 * 60 * 60 * 1000 && time <= anchor; });
}
export function lastHydrationDate(entries: readonly HydrationEntry[], beforeOrOnDate: string): string | null {
  return entries.filter((entry) => entry.date <= beforeOrOnDate).map((entry) => entry.date).sort().at(-1) ?? null;
}
export function daysWithoutHydration(lastDate: string | null, today: string): number { if (!lastDate) return 99; return Math.max(0, Math.floor((new Date(`${today}T12:00:00Z`).getTime() - new Date(`${lastDate}T12:00:00Z`).getTime()) / 86_400_000)); }
export type HydrationMessageBand = keyof typeof MESSAGE_VARIANTS;
export function hydrationMessageBand(lastDate: string | null, today: string, notificationIndex = 0): HydrationMessageBand {
  if (!lastDate && notificationIndex < 3) return 'today';
  const days = daysWithoutHydration(lastDate, today);
  if (days === 0 && notificationIndex < 2) return 'recent';
  if (days === 0) return 'today';
  if (days === 1) return 'oneDay';
  return 'days';
}
export function hydrationMessage(lastDate: string | null, today: string, notificationIndex = 0): string {
  const variants = MESSAGE_VARIANTS[hydrationMessageBand(lastDate, today, notificationIndex)];
  const seed = [...today].reduce((sum, char) => sum + char.charCodeAt(0), notificationIndex * 17);
  return variants[seed % variants.length];
}

export interface HydrationReminder { date: string; time: string; fireAt: Date; body: string; index: number; }
export function nextCivilDate(date: string): string { const value = new Date(`${date}T12:00:00.000Z`); value.setUTCDate(value.getUTCDate() + 1); return value.toISOString().slice(0, 10); }
export function hydrationReminderTimes(today: string, now: Date, settings: HydrationSettings, lastDate: string | null): HydrationReminder[] {
  if (!settings.enabled) return [];
  const result: HydrationReminder[] = [];
  let date = today;
  for (let dayOffset = 0; dayOffset < 3; dayOffset += 1) {
    const weekday = new Date(`${date}T12:00:00.000Z`).getUTCDay();
    if (settings.workDays.includes(weekday)) {
      const start = toMinutes(settings.startTime);
      const end = toMinutes(settings.endTime);
      const lunchStart = toMinutes(settings.lunchStartTime);
      const lunchEnd = lunchStart + settings.lunchMinutes;
      for (let minute = start, index = 0; minute <= end; minute += settings.intervalMinutes, index += 1) {
        if (settings.avoidLunch && minute >= lunchStart && minute < lunchEnd) continue;
        const time = fromMinutes(minute);
        const fireAt = new Date(`${date}T${time}:00`);
        if (fireAt.getTime() <= now.getTime()) continue;
        result.push({ date, time, fireAt, body: hydrationMessage(lastDate, today, result.length), index: result.length });
        if (result.length >= 40) return result;
      }
    }
    date = nextCivilDate(date);
  }
  return result;
}
export function isHydrationLate(entries: readonly HydrationEntry[], today: string, now: Date, settings: HydrationSettings): boolean {
  if (!settings.enabled || totalForDate(entries, today) >= settings.goalMl) return false;
  const reminders = hydrationReminderTimes(today, new Date(`${today}T00:00:00`), { ...settings, enabled: true }, lastHydrationDate(entries, today));
  return reminders.filter((reminder) => reminder.date === today && reminder.fireAt.getTime() <= now.getTime()).length >= 2;
}
export function currentStreak(entries: readonly HydrationEntry[], goalMl: number, today: string): number {
  let streak = 0; let date = today;
  while (totalForDate(entries, date) >= goalMl) { streak += 1; date = (() => { const value = new Date(`${date}T12:00:00.000Z`); value.setUTCDate(value.getUTCDate() - 1); return value.toISOString().slice(0, 10); })(); }
  return streak;
}
export function earnedHydrationMedals(entries: readonly HydrationEntry[], goalMl: number, today: string): string[] {
  const dates = [...new Set(entries.map((entry) => entry.date))].sort();
  const earned = new Set<string>();
  if (entries.length) earned.add('primeira-gota');
  if (dates.some((date) => totalForDate(entries, date) >= goalMl)) earned.add('meta-dia');
  if (currentStreak(entries, goalMl, today) >= 3) earned.add('tres-dias');
  if (currentStreak(entries, goalMl, today) >= 7) earned.add('sete-dias');
  const week = Array.from({ length: 7 }, (_, index) => { const value = new Date(`${today}T12:00:00.000Z`); value.setUTCDate(value.getUTCDate() - index); return value.toISOString().slice(0, 10); });
  if (week.every((date) => totalForDate(entries, date) >= goalMl)) earned.add('semana-perfeita');
  return [...earned];
}
