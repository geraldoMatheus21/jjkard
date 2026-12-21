import { isSupabaseConfigured, supabase } from '../lib/supabase';

export interface InviteCodeRecord {
  code: string;
  createdBy: string;
  allowedEmail: string | null;
  maxUses: number;
  usesCount: number;
  active: boolean;
  createdAt: string;
}

const LOCAL_INVITES_KEY = 'jjk_card_rpg_invites_v1';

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

export async function listInviteCodes(): Promise<InviteCodeRecord[]> {
  const local = readLocalInvites();
  if (!isSupabaseConfigured || !supabase) return local;

  const { data, error } = await supabase
    .from('invite_codes')
    .select('code, created_by, allowed_email, max_uses, uses_count, active, created_at')
    .order('created_at', { ascending: false })
    .limit(40);

  if (error || !data) return local;

  const mapped: InviteCodeRecord[] = data.map((row) => ({
    code: String(row.code),
    createdBy: String(row.created_by),
    allowedEmail: row.allowed_email ? String(row.allowed_email).toLowerCase() : null,
    maxUses: Number(row.max_uses ?? 1),
    usesCount: Number(row.uses_count ?? 0),
    active: Boolean(row.active),
    createdAt: String(row.created_at),
  }));
  saveLocalInvites(mapped);
  return mapped;
}

export async function createInviteCode(
  createdBy: string,
  maxUses = 1,
  allowedEmail?: string
): Promise<{ ok: true; invite: InviteCodeRecord } | { ok: false; error: string }> {
  const code = generateRandomCode();
  const normalizedEmail = allowedEmail?.trim().toLowerCase() || null;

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
      const invite: InviteCodeRecord = {
        code: String(row.code),
        createdBy: String(row.created_by),
        allowedEmail: row.allowed_email ? String(row.allowed_email).toLowerCase() : null,
        maxUses: Number(row.max_uses ?? maxUses),
        usesCount: Number(row.uses_count ?? 0),
        active: Boolean(row.active),
        createdAt: String(row.created_at),
      };
      saveLocalInvites([invite, ...readLocalInvites()]);
      return { ok: true, invite };
    }
  }

  const invite: InviteCodeRecord = {
    code,
    createdBy,
    allowedEmail: normalizedEmail,
    maxUses,
    usesCount: 0,
    active: true,
    createdAt: new Date().toISOString(),
  };
  saveLocalInvites([invite, ...readLocalInvites()]);
  return { ok: true, invite };
}

export async function redeemInviteCode(
  code: string,
  username: string,
  email?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const clean = code.trim().toUpperCase();
  const cleanEmail = email?.trim().toLowerCase() ?? '';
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
    return { ok: true };
  }

  const current = readLocalInvites();
  const target = current.find((i) => i.code === clean && i.active && i.usesCount < i.maxUses);
  if (!target) {
    return { ok: false, error: 'Código de convite inválido ou já utilizado.' };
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
        }
      : i
  );
  saveLocalInvites(next);
  return { ok: true };
}
