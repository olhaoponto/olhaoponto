import { describe, expect, it } from 'vitest';
import { ALERT_THRESHOLDS, LUNCH_REMINDER_MINUTES, describeAlert, getAlertThresholds, getCurrentAlert, getReachedAlerts } from '../utils/alerts';

describe('alerts', () => {
  it('mantém o lembrete de pausa separado e usa 8h24 mais avisos relativos', () => {
    expect(LUNCH_REMINDER_MINUTES).toBe(240);
    expect(ALERT_THRESHOLDS.map((item) => item.minutes)).toEqual([504, 520, 550, 565, 570, 575, 579, 580]);
    expect(getAlertThresholds(600).map((item) => item.minutes)).toEqual([504, 540, 570, 585, 590, 595, 599, 600]);
  });

  it('calcula os avisos a partir do limite escolhido', () => {
    expect(getCurrentAlert(503)).toBe(null);
    expect(getCurrentAlert(504)).toMatchObject({ minutes: 504, level: 'info' });
    expect(getCurrentAlert(550)).toMatchObject({ minutes: 550, remainingMinutes: 30 });
    expect(getCurrentAlert(575)).toMatchObject({ minutes: 575, remainingMinutes: 5 });
    expect(getCurrentAlert(580)).toMatchObject({ minutes: 580, level: 'blocking', remainingMinutes: 0 });
    expect(getReachedAlerts(580)[0]).toMatchObject({ minutes: 580, level: 'blocking' });
  });

  it('não usa mais os marcos fixos 9h45, 9h50 e 9h55', () => {
    expect(ALERT_THRESHOLDS.some((item) => [585, 590, 595].includes(item.minutes))).toBe(false);
    expect(describeAlert(550)).toBe('09:10 trabalhadas · faltam 00:30 para o limite (09:10).');
  });
});
