import type { BattleMode, PlayerProfile } from '../types/jjk';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export interface MatchHistoryEntry {
  id: string;
  date: string;
  mode: BattleMode;
  roomName: string;
  winner: 'player' | 'enemy';
}

const HISTORY_KEY_PREFIX = 'jjk_card_rpg_history_';
const PROFILE_KEY = 'JJK_CARD_RPG_PLAYER_PROFILE';

export function readLocalProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as PlayerProfile) : null;
  } catch {
    return null;
  }
}

export function saveLocalProfile(profile: PlayerProfile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function readLocalHistory(profileId: string): MatchHistoryEntry[] {
  try {
    const raw = localStorage.getItem(`${HISTORY_KEY_PREFIX}${profileId}`);
    return raw ? (JSON.parse(raw) as MatchHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export async function syncPlayerProfile(profile: PlayerProfile): Promise<PlayerProfile> {
  saveLocalProfile(profile);
  if (!isSupabaseConfigured || !supabase) return profile;

  const { data, error } = await supabase
    .from('player_profiles')
    .upsert(
      {
        id: profile.id,
        username: profile.username,
        selected_team_ids: profile.selectedTeamIds,
        selected_deck_card_ids: profile.selectedDeckCardIds ?? [],
        victories: profile.victories,
        defeats: profile.defeats,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select('id, username, role, selected_team_ids, selected_deck_card_ids, victories, defeats')
    .single();

  if (error || !data) return profile;

  const synced: PlayerProfile = {
    id: String(data.id),
    username: String(data.username),
    createdAt: profile.createdAt,
    role: data.role === 'admin' ? 'admin' : 'player',
    selectedTeamIds: Array.isArray(data.selected_team_ids) ? (data.selected_team_ids as string[]) : profile.selectedTeamIds,
    selectedDeckCardIds: Array.isArray(data.selected_deck_card_ids)
      ? (data.selected_deck_card_ids as string[])
      : profile.selectedDeckCardIds,
    victories: Number(data.victories ?? profile.victories),
    defeats: Number(data.defeats ?? profile.defeats),
  };

  saveLocalProfile(synced);
  return synced;
}

export async function fetchHistoryRemoteFirst(profileId: string): Promise<MatchHistoryEntry[]> {
  const local = readLocalHistory(profileId);
  if (!isSupabaseConfigured || !supabase) return local;

  const { data, error } = await supabase
    .from('match_history')
    .select('id, room_name, mode, winner, played_at')
    .eq('profile_id', profileId)
    .order('played_at', { ascending: false });

  if (error || !data) return local;

  const mapped: MatchHistoryEntry[] = data.map((row) => ({
    id: String(row.id),
    roomName: String(row.room_name),
    mode: row.mode as BattleMode,
    winner: row.winner as 'player' | 'enemy',
    date: new Date(String(row.played_at)).toLocaleString('pt-BR'),
  }));

  localStorage.setItem(`${HISTORY_KEY_PREFIX}${profileId}`, JSON.stringify(mapped));
  return mapped;
}

export async function recordMatchHistory(input: {
  profileId: string;
  roomId?: string | null;
  roomName: string;
  mode: BattleMode;
  winner: 'player' | 'enemy';
  currentHistory: MatchHistoryEntry[];
}): Promise<MatchHistoryEntry[]> {
  const entry: MatchHistoryEntry = {
    id: `match-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    date: new Date().toLocaleString('pt-BR'),
    mode: input.mode,
    roomName: input.roomName,
    winner: input.winner,
  };

  const nextLocal = [entry, ...input.currentHistory];
  localStorage.setItem(`${HISTORY_KEY_PREFIX}${input.profileId}`, JSON.stringify(nextLocal));

  if (isSupabaseConfigured && supabase) {
    await supabase.from('match_history').insert({
      id: entry.id,
      profile_id: input.profileId,
      room_id: input.roomId ?? null,
      room_name: input.roomName,
      mode: input.mode,
      winner: input.winner,
    });
  }

  return nextLocal;
}
