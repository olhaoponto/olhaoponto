import { describe, expect, it } from 'vitest';
import { absenceMessage, daysSinceLastPunch } from '../utils/return-resume';

const entry = (data: string) => ({ data, registrado_em: `${data}T12:00:00.000Z` });

describe('mensagem de retorno ao ponto', () => {
  it('usa a faixa de 2 dias', () => {
    expect(absenceMessage(daysSinceLastPunch([entry('2026-12-06')], '2026-12-08'))).toContain('Faz 2 dias');
  });

  it('usa a faixa de 3 a 6 dias', () => {
    expect(absenceMessage(daysSinceLastPunch([entry('2026-12-02')], '2026-12-07'))).toContain('Faz 5 dias');
  });

  it('usa a faixa de 7 ou mais dias', () => {
    expect(absenceMessage(daysSinceLastPunch([entry('2026-11-20')], '2026-12-08'))).toContain('um passo de cada vez');
  });

  it('não mostra incentivo antes de dois dias ou sem histórico', () => {
    expect(absenceMessage(daysSinceLastPunch([entry('2026-12-07')], '2026-12-08'))).toBeNull();
    expect(absenceMessage(daysSinceLastPunch([], '2026-12-08'))).toBeNull();
  });
});
