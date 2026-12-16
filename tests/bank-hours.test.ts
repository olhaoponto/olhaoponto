import { describe, expect, it } from 'vitest';
import { calculateBankBalance } from '../utils/bank-hours';
import type { TimeEntry } from '../utils/work-time';
import { DEFAULT_WORK_SCHEDULE } from '../utils/work-schedules';

const stamp = (day: string, time: string) => `${day}T${time}:00-03:00`;
const entry = (kind: TimeEntry['tipo'], day: string, time: string): TimeEntry => ({ tipo: kind, data: day, registrado_em: stamp(day, time) });

describe('bank-hours', () => {
  it('soma o banco estimado do app a créditos e débitos externos sem sobrescrever nenhum deles', () => {
    const entries = [
      entry('entrada', '2026-11-03', '08:00'), entry('saida_almoco', '2026-11-03', '12:00'),
      entry('volta_almoco', '2026-11-03', '13:00'), entry('saida', '2026-11-03', '18:00'),
    ];
    expect(calculateBankBalance(entries, [{ saldo_minutos: 300 }, { saldo_minutos: -30 }], stamp('2026-11-03', '18:00')))
      .toEqual({ appMinutes: 36, externalMinutes: 270, totalMinutes: 306 });
  });

  it('preserva saldos externos negativos quando não há horas extras calculadas', () => {
    expect(calculateBankBalance([], [{ saldo_minutos: -90 }])).toEqual({ appMinutes: 0, externalMinutes: -90, totalMinutes: -90 });
  });

  it('calcula o exemplo de 1h no aplicativo mais 5h informadas pela empresa como 6h', () => {
    const entries = [
      entry('entrada', '2026-11-03', '08:00'), entry('saida_almoco', '2026-11-03', '12:00'),
      entry('volta_almoco', '2026-11-03', '13:00'), entry('saida', '2026-11-03', '19:00'),
    ];
    expect(calculateBankBalance(entries, [{ saldo_minutos: 300 }], stamp('2026-11-03', '19:00')).totalMinutes).toBe(396);
  });

  it('inclui intercorrência como débito próprio sem alterar o saldo externo', () => {
    expect(calculateBankBalance([], [{ saldo_minutos: 60 }], new Date(), DEFAULT_WORK_SCHEDULE, [{ debito_minutos: 90 }]))
      .toMatchObject({ externalMinutes: 60, occurrenceMinutes: -90, totalMinutes: -30 });
  });
});
