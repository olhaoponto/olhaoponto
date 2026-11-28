import { describe, expect, it } from 'vitest';
import { dominoInviteStateText, isDominoInviteActive } from './domino-invite';

describe('convites de dominó', () => {
  const now = new Date('2026-11-28T15:00:00.000Z');

  it('distingue convite ativo de expirado', () => {
    expect(isDominoInviteActive('2026-11-28T15:00:01.000Z', now)).toBe(true);
    expect(isDominoInviteActive('2026-11-28T15:00:00.000Z', now)).toBe(false);
    expect(isDominoInviteActive('não é uma data', now)).toBe(false);
  });

  it('gera textos claros para os estados do convite', () => {
    expect(dominoInviteStateText('pending', 'Marina')).toBe('Convite enviado a Marina · aguardando');
    expect(dominoInviteStateText('accepted', 'Marina')).toBe('Marina aceitou! O jogo ao vivo chega na próxima versão.');
    expect(dominoInviteStateText('declined', 'Marina')).toBe('Marina não pôde agora.');
    expect(dominoInviteStateText('cancelled', 'Marina')).toBe('Você cancelou este convite.');
  });
});
