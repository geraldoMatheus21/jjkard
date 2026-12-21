import { isSupabaseConfigured, supabase } from '../lib/supabase';

export interface InviteCodeRecord {
  code: string;
  createdBy: string;
  allowedEmail: string | null;
  maxUses: number;
  usesCount: number;
  active: boolean;
  createdAt: string;
  expiresAt: string;
}

export interface InviteRequestRecord {
  id: string;
  requesterName: string;
  requesterEmail: string;
  status: 'pending' | 'approved' | 'rejected';
  issuedCode: string | null;
  createdAt: string;
}

export interface ActiveTokenSession {
  code: string;
  email: string;
  expiresAt: string;
}

const LOCAL_INVITES_KEY = 'jjk_card_rpg_invites_v1';
const LOCAL_REQUESTS_KEY = 'jjk_card_rpg_invite_requests_v1';
const ACTIVE_TOKEN_KEY = 'jjk_card_rpg_active_token_v1';
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function generateRandomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `JJK-${pick(4)}-${pick(4)}`;
}

function readLocalInvites(): InviteCodeRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_INVITES_KEY);
    return raw ? (JSON.parse(raw) as InviteCodeRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalInvites(items: InviteCodeRecord[]): void {
  localStorage.setItem(LOCAL_INVITES_KEY, JSON.stringify(items));
}

function readLocalRequests(): InviteRequestRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_REQUESTS_KEY);
    return raw ? (JSON.parse(raw) as InviteRequestRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalRequests(items: InviteRequestRecord[]): void {
  localStorage.setItem(LOCAL_REQUESTS_KEY, JSON.stringify(items));
}

export function readActiveTokenSession(): ActiveTokenSession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_TOKEN_KEY);
    return raw ? (JSON.parse(raw) as ActiveTokenSession) : null;
  } catch {
    return null;
  }
}

export function saveActiveTokenSession(session: ActiveTokenSession | null): void {
  if (!session) {
    localStorage.removeItem(ACTIVE_TOKEN_KEY);
    return;
  }
  localStorage.setItem(ACTIVE_TOKEN_KEY, JSON.stringify(session));
}

export async function renewActiveTokenIfNeeded(
  isUserLoggedIn: boolean
): Promise<{ valid: boolean; renewed: boolean; expiresAt: string | null }> {
  const session = readActiveTokenSession();
  if (!session) {
    return { valid: true, renewed: false, expiresAt: null };
  }

  const now = Date.now();
  const expMs = new Date(session.expiresAt).getTime();
  const remainingMs = expMs - now;

  // Se o jogador NAO esta logado e o token venceu, invalida a sessao
  if (!isUserLoggedIn && remainingMs <= 0) {
    saveActiveTokenSession(null);
    return { valid: false, renewed: false, expiresAt: session.expiresAt };
  }

  // Se o jogador ESTA logado no momento em que esta perto de vencer (<= 1h) ou no exato instante da expiracao, renova +24h
  const RENEW_WINDOW_MS = 60 * 60 * 1000;
  if (isUserLoggedIn && remainingMs <= RENEW_WINDOW_MS) {
    let nextExpiresAt = new Date(now + TWENTY_FOUR_HOURS_MS).toISOString();

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('renew_invite_token_rpc', {
        p_code: session.code,
      });
      const row = Array.isArray(data) ? data[0] : data;
      if (!error && row?.ok && row?.expires_at) {
        nextExpiresAt = String(row.expires_at);
      }
    }

    const updatedLocal = readLocalInvites().map((inv) =>
      inv.code === session.code ? { ...inv, expiresAt: nextExpiresAt } : inv
    );
    saveLocalInvites(updatedLocal);
    saveActiveTokenSession({ ...session, expiresAt: nextExpiresAt });

    return { valid: true, renewed: true, expiresAt: nextExpiresAt };
  }

  return { valid: true, renewed: false, expiresAt: session.expiresAt };
}

export async function sendInviteCodeEmail(params: {
  to: string;
  code: string;
  invitedBy: string;
  name?: string;
}): Promise<{ sent: boolean; error?: string }> {
  const cleanTo = params.to.trim().toLowerCase();
  if (!cleanTo.includes('@')) {
    return { sent: false, error: 'E-mail de destino inválido.' };
  }

  if (!isSupabaseConfigured || !supabase) {
    return { sent: false, error: 'Supabase não configurado para envio remoto.' };
  }

  const { data, error } = await supabase.functions.invoke('send-invite-email', {
    body: {
      to: cleanTo,
      name: params.name ?? cleanTo.split('@')[0],
      code: params.code,
      invitedBy: params.invitedBy,
    },
  });

  if (error) {
    return { sent: false, error: error.message };
  }

  if (data && typeof data === 'object' && 'ok' in data && !data.ok) {
    return {
      sent: false,
      error: String((data as { error?: string }).error ?? 'Falha no envio do e-mail.'),
    };
  }

  return { sent: true };
}

export async function listInviteCodes(): Promise<InviteCodeRecord[]> {
  const local = readLocalInvites();
  if (!isSupabaseConfigured || !supabase) return local;

  const { data, error } = await supabase
    .from('invite_codes')
    .select('code, created_by, allowed_email, max_uses, uses_count, active, created_at, expires_at')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error || !data) return local;

  const mapped: InviteCodeRecord[] = data.map((row) => ({
    code: String(row.code),
    createdBy: String(row.created_by),
    allowedEmail: row.allowed_email ? String(row.allowed_email).toLowerCase() : null,
    maxUses: Number(row.max_uses ?? 1),
    usesCount: Number(row.uses_count ?? 0),
    active: Boolean(row.active),
    createdAt: String(row.created_at),
    expiresAt: row.expires_at
      ? String(row.expires_at)
      : new Date(Date.now() + TWENTY_FOUR_HOURS_MS).toISOString(),
  }));
  saveLocalInvites(mapped);
  return mapped;
}

export async function createInviteCode(
  createdBy: string,
  maxUses = 1,
  allowedEmail?: string
): Promise<
  | { ok: true; invite: InviteCodeRecord; emailSent: boolean; emailError?: string }
  | { ok: false; error: string }
> {
  const code = generateRandomCode();
  const normalizedEmail = allowedEmail?.trim().toLowerCase() || null;
  const fallbackExpires = new Date(Date.now() + TWENTY_FOUR_HOURS_MS).toISOString();

  let createdInvite: InviteCodeRecord | null = null;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('create_invite_code_rpc', {
      p_code: code,
      p_created_by: createdBy,
      p_max_uses: maxUses,
      p_allowed_email: normalizedEmail,
    });

    if (error) {
      return { ok: false, error: `Erro ao gerar convite: ${error.message}` };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (row) {
      createdInvite = {
        code: String(row.code),
        createdBy: String(row.created_by),
        allowedEmail: row.allowed_email ? String(row.allowed_email).toLowerCase() : null,
        maxUses: Number(row.max_uses ?? maxUses),
        usesCount: Number(row.uses_count ?? 0),
        active: Boolean(row.active),
        createdAt: String(row.created_at),
        expiresAt: row.expires_at ? String(row.expires_at) : fallbackExpires,
      };
    }
  }

  if (!createdInvite) {
    createdInvite = {
      code,
      createdBy,
      allowedEmail: normalizedEmail,
      maxUses,
      usesCount: 0,
      active: true,
      createdAt: new Date().toISOString(),
      expiresAt: fallbackExpires,
    };
  }

  saveLocalInvites([createdInvite, ...readLocalInvites()]);

  if (normalizedEmail) {
    const dispatch = await sendInviteCodeEmail({
      to: normalizedEmail,
      code: createdInvite.code,
      invitedBy: createdBy,
    });
    return {
      ok: true,
      invite: createdInvite,
      emailSent: dispatch.sent,
      emailError: dispatch.error,
    };
  }

  return { ok: true, invite: createdInvite, emailSent: false };
}

export async function createBatchInviteCodes(
  createdBy: string,
  emails: string[]
): Promise<{
  results: Array<{
    email: string;
    ok: boolean;
    code?: string;
    emailSent?: boolean;
    error?: string;
  }>;
}> {
  const uniqueEmails = Array.from(
    new Set(
      emails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes('@'))
    )
  );

  const results: Array<{
    email: string;
    ok: boolean;
    code?: string;
    emailSent?: boolean;
    error?: string;
  }> = [];

  for (const email of uniqueEmails) {
    const res = await createInviteCode(createdBy, 1, email);
    if (!res.ok) {
      results.push({ email, ok: false, error: res.error });
    } else {
      results.push({
        email,
        ok: true,
        code: res.invite.code,
        emailSent: res.emailSent,
        error: res.emailError,
      });
    }
  }

  return { results };
}

export async function redeemInviteCode(
  code: string,
  username: string,
  email?: string
): Promise<{ ok: true; expiresAt: string } | { ok: false; error: string }> {
  const clean = code.trim().toUpperCase();
  const cleanEmail = email?.trim().toLowerCase() ?? '';
  const renewedExp = new Date(Date.now() + TWENTY_FOUR_HOURS_MS).toISOString();

  if (!clean) {
    return { ok: false, error: 'Informe um código de convite válido para criar sua conta.' };
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('redeem_invite_code_rpc', {
      p_code: clean,
      p_username: username,
      p_email: cleanEmail || null,
    });

    if (error) {
      return { ok: false, error: `Erro ao validar convite: ${error.message}` };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.ok) {
      return { ok: false, error: String(row?.error_message ?? 'Código de convite inválido.') };
    }
    const finalExp = row.expires_at ? String(row.expires_at) : renewedExp;
    saveActiveTokenSession({ code: clean, email: cleanEmail, expiresAt: finalExp });
    return { ok: true, expiresAt: finalExp };
  }

  const current = readLocalInvites();
  const target = current.find((i) => i.code === clean && i.active && i.usesCount < i.maxUses);
  if (!target) {
    return { ok: false, error: 'Código de convite inválido ou já utilizado.' };
  }
  if (new Date(target.expiresAt).getTime() <= Date.now()) {
    saveLocalInvites(current.map((i) => (i.code === clean ? { ...i, active: false } : i)));
    return { ok: false, error: 'Este token de convite expirou (limite de 24 horas).' };
  }
  if (target.allowedEmail && target.allowedEmail !== cleanEmail) {
    return { ok: false, error: 'Este código está vinculado a outro e-mail autorizado.' };
  }

  const next = current.map((i) =>
    i.code === clean
      ? {
          ...i,
          usesCount: i.usesCount + 1,
          active: i.usesCount + 1 < i.maxUses,
          expiresAt: renewedExp,
        }
      : i
  );
  saveLocalInvites(next);
  saveActiveTokenSession({ code: clean, email: cleanEmail, expiresAt: renewedExp });
  return { ok: true, expiresAt: renewedExp };
}

export async function requestInviteAccess(
  requesterName: string,
  requesterEmail: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const cleanName = requesterName.trim();
  const cleanEmail = requesterEmail.trim().toLowerCase();

  if (cleanName.length < 2) {
    return { ok: false, error: 'Informe seu nome ou apelido.' };
  }
  if (!cleanEmail.includes('@')) {
    return { ok: false, error: 'Informe um e-mail válido para receber o código.' };
  }

  const entry: InviteRequestRecord = {
    id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    requesterName: cleanName,
    requesterEmail: cleanEmail,
    status: 'pending',
    issuedCode: null,
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('invite_requests').insert({
      id: entry.id,
      requester_name: entry.requesterName,
      requester_email: entry.requesterEmail,
      status: 'pending',
    });

    if (error) {
      if (error.code === '23505') {
        return { ok: false, error: 'Já existe uma solicitação pendente para este e-mail.' };
      }
      return { ok: false, error: `Erro ao enviar solicitação: ${error.message}` };
    }
  }

  saveLocalRequests([entry, ...readLocalRequests()]);
  return { ok: true };
}

export async function listInviteRequests(): Promise<InviteRequestRecord[]> {
  const local = readLocalRequests();
  if (!isSupabaseConfigured || !supabase) return local;

  const { data, error } = await supabase
    .from('invite_requests')
    .select('id, requester_name, requester_email, status, issued_code, created_at')
    .order('created_at', { ascending: false })
    .limit(40);

  if (error || !data) return local;

  const mapped: InviteRequestRecord[] = data.map((row) => ({
    id: String(row.id),
    requesterName: String(row.requester_name),
    requesterEmail: String(row.requester_email),
    status: (row.status as InviteRequestRecord['status']) ?? 'pending',
    issuedCode: row.issued_code ? String(row.issued_code) : null,
    createdAt: String(row.created_at),
  }));
  saveLocalRequests(mapped);
  return mapped;
}

export async function approveInviteRequest(
  request: InviteRequestRecord,
  creatorUsername: string
): Promise<
  | { ok: true; invite: InviteCodeRecord; emailDispatched: boolean; emailError?: string }
  | { ok: false; error: string }
> {
  const created = await createInviteCode(creatorUsername, 1, request.requesterEmail);
  if (!created.ok) return created;

  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('invite_requests')
      .update({
        status: 'approved',
        issued_code: created.invite.code,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', request.id);
  }

  const nextLocal = readLocalRequests().map((r) =>
    r.id === request.id
      ? { ...r, status: 'approved' as const, issuedCode: created.invite.code }
      : r
  );
  saveLocalRequests(nextLocal);

  return {
    ok: true,
    invite: created.invite,
    emailDispatched: created.emailSent,
    emailError: created.emailError,
  };
}

export async function rejectInviteRequest(
  requestId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('invite_requests')
      .update({
        status: 'rejected',
        resolved_at: new Date().toISOString(),
      })
      .eq('id', requestId);

    if (error) {
      return { ok: false, error: `Erro ao recusar solicita??o: ${error.message}` };
    }
  }

  const nextLocal = readLocalRequests().map((r) =>
    r.id === requestId ? { ...r, status: 'rejected' as const } : r
  );
  saveLocalRequests(nextLocal);
  return { ok: true };
}
