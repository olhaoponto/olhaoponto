import type { DominoInviteStatus } from '@/types/app';

export function isDominoInviteActive(expiresAt: string, now: Date = new Date()): boolean {
  const expiry = Date.parse(expiresAt);
  return Number.isFinite(expiry) && expiry > now.getTime();
}

export function dominoInviteStateText(status: DominoInviteStatus, name: string): string {
  if (status === 'accepted') return `${name} aceitou! O jogo ao vivo chega na próxima versão.`;
  if (status === 'declined') return `${name} não pôde agora.`;
  if (status === 'cancelled') return 'Você cancelou este convite.';
  return `Convite enviado a ${name} · aguardando`;
}
