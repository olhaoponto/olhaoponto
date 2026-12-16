import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TimeEntry } from '../types/app';

const mocks = vi.hoisted(() => ({
  schedule: vi.fn().mockResolvedValue('notification-id'),
  cancelAll: vi.fn().mockResolvedValue(undefined),
  cancelScheduled: vi.fn().mockResolvedValue(undefined),
  getScheduled: vi.fn().mockResolvedValue([]),
  getPermissions: vi.fn().mockResolvedValue({ status: 'granted' }),
  setChannel: vi.fn().mockResolvedValue(undefined),
  setCategory: vi.fn().mockResolvedValue(undefined),
  dismissAll: vi.fn().mockResolvedValue(undefined),
  setHandler: vi.fn(),
}));

vi.mock('expo-notifications', () => ({
  setNotificationHandler: mocks.setHandler,
  scheduleNotificationAsync: mocks.schedule,
  cancelAllScheduledNotificationsAsync: mocks.cancelAll,
  cancelScheduledNotificationAsync: mocks.cancelScheduled,
  getAllScheduledNotificationsAsync: mocks.getScheduled,
  getPermissionsAsync: mocks.getPermissions,
  setNotificationChannelAsync: mocks.setChannel,
  setNotificationCategoryAsync: mocks.setCategory,
  dismissAllNotificationsAsync: mocks.dismissAll,
  AndroidImportance: { MAX: 5, HIGH: 4 },
  AndroidAudioUsage: { ALARM: 'alarm' },
  AndroidAudioContentType: { SONIFICATION: 'sonification' },
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('../services/day-occurrence-service', () => ({ isDayOccurrenceActive: vi.fn().mockResolvedValue(false) }));
vi.mock('../services/streak-service', () => ({ loadStreak: vi.fn().mockResolvedValue(null) }));

import { cancelAlarmTestNotification, scheduleAlarmTestNotification, scheduleDayNotifications, scheduleMeetingNotifications } from '../services/notification-service';
import { DEFAULT_WORK_SCHEDULE } from '../utils/work-schedules';

type ScheduledRequest = { content: { data?: { type?: string; [key: string]: unknown }; sound?: string | boolean | null; categoryIdentifier?: string; autoDismiss?: boolean; sticky?: boolean }; trigger?: { date?: Date; channelId?: string; type?: string; seconds?: number; repeats?: boolean } };
const at = (value: string) => new Date(value).toISOString();
function entry(tipo: TimeEntry['tipo'], time: string): TimeEntry {
  return {
    id: `${tipo}-${time}`,
    user_id: 'user-1',
    data: '2026-11-05',
    tipo,
    registrado_em: at(`2026-11-05T${time}:00-03:00`),
    horario_informado_manual: false,
    editado: false,
    justificativa: null,
    criado_em: at('2026-11-05T08:00:00-03:00'),
    atualizado_em: at('2026-11-05T08:00:00-03:00'),
  };
}
const requests = (): ScheduledRequest[] => mocks.schedule.mock.calls.map(([request]) => request as ScheduledRequest);

beforeEach(() => {
  mocks.schedule.mockClear();
  mocks.cancelAll.mockClear();
  mocks.cancelScheduled.mockClear();
  mocks.getScheduled.mockReset().mockResolvedValue([]);
  mocks.getPermissions.mockReset().mockResolvedValue({ status: 'granted' });
  mocks.setChannel.mockClear();
  mocks.setCategory.mockClear();
  mocks.dismissAll.mockClear();
});

describe('scheduleDayNotifications', () => {
  it('agenda uma notificação às quatro horas se o almoço ainda não começou', async () => {
    await scheduleDayNotifications([entry('entrada', '08:00')], {
      userId: 'user-1',
      alertPreferences: { alerta_pausa_almoco: true },
      now: new Date('2026-11-05T11:00:00-03:00'),
    });

    const reminder = requests().find((request) => request.content.data?.type === 'lunch-start');
    expect(reminder?.trigger?.date).toEqual(new Date('2026-11-05T12:00:00-03:00'));
  });

  it('personaliza a antecedência do aviso pré-almoço sem depender de um horário fixo', async () => {
    await scheduleDayNotifications([entry('entrada', '08:00')], {
      userId: 'user-1',
      lunchReminderMinutes: 180,
      alertPreferences: { alerta_pausa_almoco: true },
      now: new Date('2026-11-05T10:00:00-03:00'),
    });
    const reminder = requests().find((request) => request.content.data?.type === 'lunch-start');
    expect(reminder?.trigger?.date).toEqual(new Date('2026-11-05T11:00:00-03:00'));
  });

  it('permite desligar separadamente o aviso pré-almoço e o aviso de retorno', async () => {
    await scheduleDayNotifications([entry('entrada', '08:00'), entry('saida_almoco', '11:30')], {
      userId: 'user-1',
      lunchReturnEnabled: false,
      alertPreferences: { alerta_pausa_almoco: false },
      now: new Date('2026-11-05T12:15:00-03:00'),
    });
    expect(requests().some((request) => request.content.data?.type === 'lunch-start')).toBe(false);
    expect(requests().some((request) => request.content.data?.type === 'lunch-return')).toBe(false);
  });

  it('avisa cinco minutos antes do retorno calculado a partir da saída real para almoço', async () => {
    await scheduleDayNotifications([entry('entrada', '08:00'), entry('saida_almoco', '11:30')], {
      userId: 'user-1',
      lunchMinutes: 60,
      now: new Date('2026-11-05T12:15:00-03:00'),
    });

    const scheduled = requests();
    const reminder = scheduled.find((request) => request.content.data?.type === 'lunch-return');
    expect(reminder?.trigger?.date).toEqual(new Date('2026-11-05T12:25:00-03:00'));
    expect(scheduled.some((request) => request.content.data?.type === 'lunch-start')).toBe(false);
  });

  it('usa o canal de alarme no retorno do almoço quando o som está ligado', async () => {
    await scheduleDayNotifications([entry('entrada', '08:00'), entry('saida_almoco', '11:30')], {
      now: new Date('2026-11-05T12:15:00-03:00'),
      soundEnabled: true,
    });
    const reminder = requests().find((request) => request.content.data?.type === 'lunch-return');
    expect(reminder?.content.sound).toBe('alarme_ponto');
    expect(reminder?.content.categoryIdentifier).toBe('alarme');
    expect(reminder?.content.autoDismiss).toBe(true);
    expect(reminder?.content.sticky).toBe(false);
    expect(reminder?.trigger).toMatchObject({ channelId: 'alarme-jornada-v1' });
    expect(mocks.setChannel).toHaveBeenCalledWith('alarme-jornada-v1', expect.objectContaining({ sound: 'alarme_ponto', bypassDnd: true, importance: 5, audioAttributes: { usage: 'alarm', contentType: 'sonification' } }));
  });

  it('agenda o aviso de jornada completa no horário final fixo mesmo que a entrada tenha sido atrasada', async () => {
    await scheduleDayNotifications([entry('entrada', '08:10')], {
      userId: 'user-1',
      workSchedule: DEFAULT_WORK_SCHEDULE,
      now: new Date('2026-11-05T17:00:00-03:00'),
    });

    const reminder = requests().find((request) => request.content.data?.type === 'shift-complete');
    expect(reminder?.trigger?.date).toEqual(new Date('2026-11-05T17:24:00-03:00'));
  });

  it('respeita o toggle de 9h, mas conserva a notificação do limite crítico', async () => {
    await scheduleDayNotifications([
      entry('entrada', '08:00'),
      entry('saida_almoco', '12:00'),
      entry('volta_almoco', '13:00'),
    ], {
      userId: 'user-1',
      alertPreferences: { alerta_30min_antes: false },
      now: new Date('2026-11-05T13:00:00-03:00'),
    });
    const alerts = requests().filter((request) => request.content.data?.type === 'work-alert');
    expect(alerts.some((request) => (request.content.data as { minutes?: number }).minutes === 550)).toBe(false);
    expect(alerts.some((request) => (request.content.data as { minutes?: number }).minutes === 580)).toBe(true);
  });

  it('não cancela lembretes da Agenda ao recalcular alertas de jornada', async () => {
    mocks.getScheduled.mockResolvedValue([
      { identifier: 'work-reminder', content: { data: { type: 'lunch-return' } } },
      { identifier: 'meeting-reminder', content: { data: { type: 'meeting-reminder', user_id: 'user-1' } } },
    ]);

    await scheduleDayNotifications([], { userId: 'user-1', now: new Date('2026-11-05T12:00:00-03:00') });

    expect(mocks.cancelScheduled).toHaveBeenCalledTimes(1);
    expect(mocks.cancelScheduled).toHaveBeenCalledWith('work-reminder');
    expect(mocks.cancelScheduled).not.toHaveBeenCalledWith('meeting-reminder');
  });

  it('não agenda alertas quando o dia foi encerrado por intercorrência', async () => {
    await scheduleDayNotifications([entry('entrada', '08:00')], { userId: 'user-1', dayClosed: true, now: new Date('2026-11-05T12:00:00-03:00') });
    expect(mocks.schedule).not.toHaveBeenCalled();
  });

  it('agenda um lembrete local por reunião para o usuário atual', async () => {
    const result = await scheduleMeetingNotifications([{
      id: 'meeting-1',
      title: 'Reunião de equipe',
      starts_at: '2026-11-07T16:30:00.000Z',
      reminder_minutes: 5,
    }], { userId: 'user-1', now: new Date('2026-11-07T16:00:00.000Z') });

    expect(result).toEqual({ permissionGranted: true, scheduledCount: 1 });
    const reminder = requests().find((request) => request.content.data?.type === 'meeting-reminder');
    expect(reminder?.trigger?.date).toEqual(new Date('2026-11-07T16:25:00.000Z'));
  });

  it('agenda o teste do alarme para cinco segundos', async () => {
    await scheduleAlarmTestNotification();
    expect(mocks.schedule).toHaveBeenCalledWith(expect.objectContaining({
      content: expect.objectContaining({ data: { type: 'alarm-test' }, sound: 'alarme_ponto' }),
      trigger: expect.objectContaining({ type: 'timeInterval', seconds: 5, repeats: false, channelId: 'alarme-jornada-v1' }),
    }));
  });

  it('cancela o teste agendado e dispensa as notificações', async () => {
    mocks.getScheduled.mockResolvedValue([{ identifier: 'alarm-test-id', content: { data: { type: 'alarm-test' } } }]);
    await cancelAlarmTestNotification();
    expect(mocks.cancelScheduled).toHaveBeenCalledWith('alarm-test-id');
    expect(mocks.dismissAll).toHaveBeenCalledTimes(1);
  });
});
