import type { TimeEntry } from '../types/app';

function civilDayNumber(value: string): number {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date.getTime() : Number.NaN;
}

/** Retorna a quantidade de dias civis desde a última batida conhecida no aparelho. */
export function daysSinceLastPunch(entries: readonly Pick<TimeEntry, 'data' | 'registrado_em'>[], today: string): number | null {
  const todayNumber = civilDayNumber(today);
  if (!Number.isFinite(todayNumber)) return null;
  const lastDate = entries
    .map((entry) => entry.data || '')
    .filter((date) => Number.isFinite(civilDayNumber(date)) && civilDayNumber(date) <= todayNumber)
    .sort()
    .at(-1);
  if (!lastDate) return null;
  return Math.max(0, Math.floor((todayNumber - civilDayNumber(lastDate)) / 86_400_000));
}

export function absenceMessage(days: number | null): string | null {
  if (days === null || days < 2) return null;
  if (days === 2) return 'Faz 2 dias que você não bate o ponto. Que tal retomar hoje? Cada dia conta!';
  if (days <= 6) return `Faz ${days} dias que você não bate o ponto. Que tal retomar hoje? Cada dia conta!`;
  return `Faz ${days} dias que você não bate o ponto. Seu ritmo pode recomeçar hoje, um passo de cada vez.`;
}
