import type { AlertPreferences } from '../types/app';
import { DEFAULT_SAFE_LIMIT_MINUTES, formatMinutesHHMM } from './work-time';

export const LUNCH_REMINDER_MINUTES = 240;
export const MIN_LUNCH_REMINDER_MINUTES = 60;
export const MAX_LUNCH_REMINDER_MINUTES = 480;
export const NORMAL_WORK_MINUTES = 504;
export const RELATIVE_WARNING_MINUTES = [60, 30, 15, 10, 5, 1] as const;

export interface AlertThreshold { minutes: number; label: string; level: 'info' | 'warning' | 'urgent' | 'blocking'; repeatEveryMinutes: number | null; }
export interface WorkAlert extends AlertThreshold { active: boolean; remainingMinutes: number; }

export function getAlertThresholds(limitMinutes = DEFAULT_SAFE_LIMIT_MINUTES): readonly AlertThreshold[] {
  const limit = Math.max(1, Math.floor(limitMinutes));
  const warnings = RELATIVE_WARNING_MINUTES
    .map((remaining) => limit - remaining)
    .filter((minutes) => minutes > 0 && minutes !== NORMAL_WORK_MINUTES)
    .map((minutes) => ({ minutes, label: `${formatMinutesHHMM(minutes)} trabalhadas · faltam ${formatMinutesHHMM(limit - minutes)} para o limite`, level: (limit - minutes <= 15 ? 'urgent' : 'warning') as AlertThreshold['level'], repeatEveryMinutes: null }));
  const normal = [{ minutes: NORMAL_WORK_MINUTES, label: 'Jornada normal completa', level: 'info' as const, repeatEveryMinutes: null }];
  return [...normal, ...warnings, { minutes: limit, label: 'Limite diário atingido', level: 'blocking' as const, repeatEveryMinutes: null }].sort((a, b) => a.minutes - b.minutes);
}

export const ALERT_THRESHOLDS: readonly AlertThreshold[] = getAlertThresholds();

function preferenceForThreshold(minutes: number, limitMinutes: number): keyof AlertPreferences | undefined {
  const remaining = limitMinutes - minutes;
  if (minutes === NORMAL_WORK_MINUTES) return 'alerta_8h24';
  if (remaining === 60) return 'alerta_1h_antes';
  if (remaining === 30) return 'alerta_30min_antes';
  if (remaining === 15) return 'alerta_15min_antes';
  if (remaining === 10) return 'alerta_10min_antes';
  if (remaining === 5) return 'alerta_5min_antes';
  if (remaining === 1) return 'alerta_1min_antes';
  return undefined;
}

export function getLunchReminderMinutes(value: unknown): number { const minutes = Number(value); return Number.isInteger(minutes) && minutes >= MIN_LUNCH_REMINDER_MINUTES && minutes <= MAX_LUNCH_REMINDER_MINUTES ? minutes : LUNCH_REMINDER_MINUTES; }
export function isWorkAlertEnabled(minutes: number, limitMinutes = DEFAULT_SAFE_LIMIT_MINUTES, preferences?: AlertPreferences | null): boolean {
  const limit = Math.max(1, Math.floor(limitMinutes));
  if (minutes >= limit) return true;
  const preference = preferenceForThreshold(minutes, limit);
  return preference ? preferences?.[preference] !== false : true;
}
function blockingThreshold(limitMinutes: number): AlertThreshold { return { minutes: limitMinutes, label: 'Limite diário atingido', level: 'blocking', repeatEveryMinutes: null }; }
export function getCurrentAlert(workedMinutes: number, limitMinutes = DEFAULT_SAFE_LIMIT_MINUTES): WorkAlert | null {
  const minutes = Math.max(0, Math.floor(workedMinutes)); const limit = Math.max(1, Math.floor(limitMinutes));
  if (minutes >= limit) return { ...blockingThreshold(limit), active: true, remainingMinutes: 0 };
  const threshold = [...getAlertThresholds(limit)].reverse().find((item) => item.minutes < limit && minutes >= item.minutes);
  return threshold ? { ...threshold, active: true, remainingMinutes: Math.max(0, limit - minutes) } : null;
}
export function getReachedAlerts(workedMinutes: number, limitMinutes = DEFAULT_SAFE_LIMIT_MINUTES): WorkAlert[] {
  const minutes = Math.max(0, Math.floor(workedMinutes)); const limit = Math.max(1, Math.floor(limitMinutes));
  const reached = getAlertThresholds(limit).filter((threshold) => threshold.minutes < limit && minutes >= threshold.minutes).map((threshold) => ({ ...threshold, active: true, remainingMinutes: Math.max(0, limit - minutes) }));
  if (minutes >= limit) reached.push({ ...blockingThreshold(limit), active: true, remainingMinutes: 0 });
  return reached.reverse();
}
export function shouldRepeatAlert(alertOrThreshold: WorkAlert | AlertThreshold, elapsedMinutes: number): boolean { const cadence = alertOrThreshold.repeatEveryMinutes; return cadence !== null && cadence > 0 && elapsedMinutes > 0 && elapsedMinutes % cadence === 0; }
export function describeAlert(workedMinutes: number, limitMinutes = DEFAULT_SAFE_LIMIT_MINUTES): string | null { const alert = getCurrentAlert(workedMinutes, limitMinutes); return alert ? `${alert.label} (${formatMinutesHHMM(workedMinutes)}).` : null; }
