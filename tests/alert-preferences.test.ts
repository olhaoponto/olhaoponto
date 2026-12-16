import { describe, expect, it } from 'vitest';
import { getLunchReminderMinutes, isWorkAlertEnabled } from '../utils/alerts';

describe('preferências de alertas', () => {
  it('usa 4h por padrão e aceita apenas valores inteiros entre 60 e 480 minutos', () => {
    expect(getLunchReminderMinutes(undefined)).toBe(240);
    expect(getLunchReminderMinutes(60)).toBe(60);
    expect(getLunchReminderMinutes('300')).toBe(300);
    expect(getLunchReminderMinutes(480)).toBe(480);
    expect(getLunchReminderMinutes(59)).toBe(240);
    expect(getLunchReminderMinutes(481)).toBe(240);
  });

  it('respeita cada aviso relativo ao limite', () => {
    expect(isWorkAlertEnabled(504, 580, { alerta_8h24: false })).toBe(false);
    expect(isWorkAlertEnabled(520, 580, { alerta_1h_antes: false })).toBe(false);
    expect(isWorkAlertEnabled(550, 580, { alerta_30min_antes: false })).toBe(false);
    expect(isWorkAlertEnabled(565, 580, { alerta_15min_antes: false })).toBe(false);
    expect(isWorkAlertEnabled(570, 580, { alerta_10min_antes: false })).toBe(false);
    expect(isWorkAlertEnabled(575, 580, { alerta_5min_antes: false })).toBe(false);
    expect(isWorkAlertEnabled(579, 580, { alerta_1min_antes: false })).toBe(false);
  });

  it('mantém sempre ativo o limite configurado', () => {
    expect(isWorkAlertEnabled(580, 580, { enabled: false })).toBe(true);
  });
});
