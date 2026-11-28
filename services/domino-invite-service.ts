import type { DominoInviteStatus, DominoInviteSummary } from '@/types/app';
import { getAuthenticatedSession, SESSION_REQUIRED_MESSAGE } from './auth-session';
import { supabase } from './supabase';
import type { ServiceResult } from './communications-service';

const networkMessage = 'Sem conexão com a internet. Tente de novo.';
const genericMessage = 'Não foi possível concluir esta operação agora.';

function friendly(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code) : '';
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  if (code === '23505') return 'Você já tem um convite aguardando resposta.';
  if (/network|fetch|connection|offline|internet|timeout|load failed/i.test(message)) return networkMessage;
  return genericMessage;
}

export async function sendDominoInvite(recipientId: string, expiresAt: string): Promise<ServiceResult<{ id: string }>> {
  const auth = await getAuthenticatedSession();
  if (!auth.session) return { data: null, error: auth.error || SESSION_REQUIRED_MESSAGE };
  if (!recipientId || !expiresAt || Date.parse(expiresAt) <= Date.now()) return { data: null, error: 'O intervalo de almoço já terminou.' };
  try {
    const { data, error } = await supabase.from('domino_invites').insert({
      sender_id: auth.session.user.id,
      recipient_id: recipientId,
      expires_at: new Date(expiresAt).toISOString(),
    }).select('id').single();
    return { data: data as { id: string } | null, error: error ? (error.code === '23505' ? 'Você já tem um convite aguardando resposta.' : friendly(error)) : null };
  } catch (error) { return { data: null, error: friendly(error) }; }
}

export async function listMyDominoInvites(): Promise<ServiceResult<DominoInviteSummary[]>> {
  try {
    const { data, error } = await supabase.rpc('list_my_domino_invites');
    return { data: data as DominoInviteSummary[] | null, error: error ? friendly(error) : null };
  } catch (error) { return { data: null, error: friendly(error) }; }
}

export async function replyDominoInvite(id: string, status: Extract<DominoInviteStatus, 'accepted' | 'declined'>): Promise<ServiceResult<void>> {
  try {
    const { data, error } = await supabase.from('domino_invites').update({ status, responded_at: new Date().toISOString() }).eq('id', id).eq('status', 'pending').select('id').maybeSingle();
    if (error) return { data: null, error: friendly(error) };
    if (!data) return { data: null, error: 'Este convite já foi respondido ou expirou.' };
    return { data: null, error: null };
  } catch (error) { return { data: null, error: friendly(error) }; }
}

export async function cancelDominoInvite(id: string): Promise<ServiceResult<void>> {
  try {
    const { data, error } = await supabase.from('domino_invites').update({ status: 'cancelled', responded_at: new Date().toISOString() }).eq('id', id).eq('status', 'pending').select('id').maybeSingle();
    if (error) return { data: null, error: friendly(error) };
    if (!data) return { data: null, error: 'Este convite já foi respondido ou cancelado.' };
    return { data: null, error: null };
  } catch (error) { return { data: null, error: friendly(error) }; }
}

export function subscribeToDominoInvites(userId: string, onChange: () => void): () => void {
  const channel = supabase.channel(`domino-invites-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'domino_invites', filter: `recipient_id=eq.${userId}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'domino_invites', filter: `sender_id=eq.${userId}` }, onChange)
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}
