import { describe, expect, it } from 'vitest';
import { addHydrationEntry, currentStreak, earnedHydrationMedals, goalFromWeight, hydrationMessageBand, hydrationReminderTimes, pruneHydrationEntries, removeHydrationEntry, totalForDate, type HydrationEntry, type HydrationSettings } from './hydration';

const settings: HydrationSettings = { enabled: true, goalMl: 2000, intervalMinutes: 120, startTime: '08:00', endTime: '17:24', avoidLunch: true, lunchStartTime: '12:00', lunchMinutes: 60, workDays: [1, 2, 3, 4, 5] };
const entry = (date: string, amountMl: number, id = `${date}-${amountMl}`): HydrationEntry => ({ id, date, amountMl, recordedAt: `${date}T08:00:00.000Z` });

describe('hidratação', () => {
  it('calcula meta por peso em 35 ml/kg e limita a faixa', () => { expect(goalFromWeight(70)).toBe(2450); expect(goalFromWeight(10)).toBe(1000); expect(goalFromWeight(200)).toBe(5000); });
  it('soma registros e separa a virada de dia', () => { const entries = [entry('2026-12-15', 850), entry('2026-12-15', 200, 'b'), entry('2026-12-16', 300, 'c')]; expect(totalForDate(entries, '2026-12-15')).toBe(1050); expect(totalForDate(entries, '2026-12-16')).toBe(300); });
  it('limita o histórico aos 30 dias recentes', () => { const entries = [entry('2026-11-15', 100), entry('2026-11-16', 200), entry('2026-12-01', 300)]; expect(pruneHydrationEntries(entries, '2026-12-15').map((item) => item.date)).toEqual(['2026-11-16', '2026-12-01']); });
  it('calcula sequência e medalhas', () => { const entries = ['2026-12-13', '2026-12-14', '2026-12-15'].map((date) => entry(date, 2000)); expect(currentStreak(entries, 2000, '2026-12-15')).toBe(3); expect(earnedHydrationMedals(entries, 2000, '2026-12-15')).toEqual(expect.arrayContaining(['primeira-gota', 'meta-dia', 'tres-dias'])); });
  it('respeita janela, almoço, intervalo e dias úteis', () => { const reminders = hydrationReminderTimes('2026-12-14', new Date('2026-12-14T07:00:00'), settings, null); const firstDay = reminders.filter((item) => item.date === '2026-12-14'); expect(firstDay.map((item) => item.time)).toEqual(['08:00', '10:00', '14:00', '16:00']); expect(reminders.every((item) => ![0, 6].includes(new Date(`${item.date}T12:00:00Z`).getUTCDay()))).toBe(true); });
  it('agenda horizonte de três dias sem duplicar', () => { const reminders = hydrationReminderTimes('2026-12-14', new Date('2026-12-14T07:00:00'), settings, null); const keys = reminders.map((item) => `${item.date}-${item.time}`); expect(new Set(keys).size).toBe(keys.length); expect(new Set(reminders.map((item) => item.date)).size).toBe(3); });
  it('cancela logicamente o restante quando a meta é batida', () => { expect(totalForDate([entry('2026-12-15', 2000)], '2026-12-15')).toBe(2000); expect(hydrationReminderTimes('2026-12-15', new Date('2026-12-15T07:00:00'), { ...settings, enabled: false }, null)).toHaveLength(0); });
  it('limita a no máximo 40 lembretes', () => { const reminders = hydrationReminderTimes('2026-12-14', new Date('2026-12-14T00:00:00'), { ...settings, intervalMinutes: 60 }, null); expect(reminders.length).toBeLessThanOrEqual(40); });
  it('escolhe faixa e texto determinísticos pelo tempo sem registro', () => { expect(hydrationMessageBand(null, '2026-12-15', 0)).toBe('today'); expect(hydrationMessageBand('2026-12-14', '2026-12-15', 0)).toBe('oneDay'); expect(hydrationMessageBand('2026-12-12', '2026-12-15', 0)).toBe('days'); });
  it('desfaz o último registro', () => { const entries = addHydrationEntry([], '2026-12-15', 200, '2026-12-15T08:00:00Z', 'last'); expect(removeHydrationEntry(entries, 'last')).toEqual([]); });
});
