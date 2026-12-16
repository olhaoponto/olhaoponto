import { describe, expect, it } from 'vitest';
import { DEFAULT_WORK_SCHEDULE, DEFAULT_WORK_SCHEDULE_VERSION, getActiveWorkSchedule, getExpectedWorkMinutes, getExpectedWorkMinutesForDate, getScheduleEndAt, getWorkScheduleForDate, migrateDefaultWorkSchedule, validateWorkSchedule } from '../utils/work-schedules';

describe('work schedules', () => {
  it('usa a jornada padrão 08:00–17:24 de segunda a sexta', () => {
    expect(DEFAULT_WORK_SCHEDULE).toMatchObject({ start_time: '08:00', end_time: '17:24', lunch_minutes: 60, work_days: [1, 2, 3, 4, 5] });
    expect(DEFAULT_WORK_SCHEDULE.day_overrides).toBeUndefined();
    expect(getExpectedWorkMinutes(DEFAULT_WORK_SCHEDULE)).toBe(504);
    expect(getExpectedWorkMinutesForDate(DEFAULT_WORK_SCHEDULE, '2026-11-12')).toBe(504);
    expect(getWorkScheduleForDate(null, '2026-11-13').end_time).toBe('17:24');
    expect(getScheduleEndAt('2026-11-09', DEFAULT_WORK_SCHEDULE)?.toISOString()).toBe('2026-11-09T20:24:00.000Z');
  });

  it('migra jornada personalizada uma única vez e não sobrescreve após a versão', () => {
    const first = migrateDefaultWorkSchedule({ work_schedules: [{ ...DEFAULT_WORK_SCHEDULE, id: 'custom', name: 'Comercial', start_time: '07:00' }], active_work_schedule_id: 'custom' });
    expect(first.migrated).toBe(true);
    expect(first.preferences.jornada_padrao_versao).toBe(DEFAULT_WORK_SCHEDULE_VERSION);
    expect(getActiveWorkSchedule(first.preferences).id).toBe(DEFAULT_WORK_SCHEDULE.id);
    const edited = { ...first.preferences, work_schedules: [{ ...DEFAULT_WORK_SCHEDULE, id: 'edited', name: 'Minha jornada', start_time: '09:00' }], active_work_schedule_id: 'edited' };
    expect(migrateDefaultWorkSchedule(edited)).toEqual({ preferences: edited, migrated: false });
  });

  it('valida jornadas personalizadas', () => {
    expect(validateWorkSchedule({ ...DEFAULT_WORK_SCHEDULE, end_time: '07:30' })).toContain('depois do início');
    expect(validateWorkSchedule({ ...DEFAULT_WORK_SCHEDULE, work_days: [] })).toContain('ao menos um dia');
  });
});
