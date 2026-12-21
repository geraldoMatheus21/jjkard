import type { BattleMode } from '../types/jjk';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export interface GameRoom {
  id: string;
  name: string;
  mode: BattleMode;
  passwordHash?: string;
  ownerUsername: string;
  createdAt: string;
  players: string[];
}

const ROOMS_STORAGE_KEY = 'jjk_card_rpg_rooms_v1';

export function hashRoomPassword(password: string): string {
  const normalized = password.trim();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function loadRooms(): GameRoom[] {
  try {
    const raw = localStorage.getItem(ROOMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GameRoom[]) : [];
  } catch {
    return [];
  }
}

export function saveRooms(rooms: GameRoom[]): void {
  localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(rooms));
}

export async function fetchRoomsRemoteFirst(): Promise<GameRoom[]> {
  const local = loadRooms();
  if (!isSupabaseConfigured || !supabase) return local;

  const { data, error } = await supabase
    .from('game_rooms')
    .select('id, name, mode, owner_username, players, created_at')
    .order('created_at', { ascending: false });

  if (error || !data) return local;

  const mapped: GameRoom[] = data.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    mode: row.mode as BattleMode,
    ownerUsername: String(row.owner_username),
    players: Array.isArray(row.players) ? (row.players as string[]) : [],
    createdAt: String(row.created_at),
  }));

  saveRooms(mapped);
  return mapped;
}

export async function createGameRoomAsync(input: {
  name: string;
  mode: BattleMode;
  password: string;
  ownerUsername: string;
}): Promise<{ ok: true; room: GameRoom; rooms: GameRoom[] } | { ok: false; error: string }> {
  const cleanName = input.name.trim();
  const cleanPassword = input.password.trim();

  if (cleanName.length < 3) {
    return { ok: false, error: 'Informe um nome de sala com pelo menos 3 caracteres.' };
  }
  if (cleanPassword.length < 4) {
    return { ok: false, error: 'A senha da sala precisa ter pelo menos 4 caracteres.' };
  }

  const roomId = `room-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('create_game_room_rpc', {
      p_id: roomId,
      p_name: cleanName,
      p_mode: input.mode,
      p_password: cleanPassword,
      p_owner_username: input.ownerUsername,
    });

    if (error) {
      return { ok: false, error: `Erro ao criar sala no Supabase: ${error.message}` };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (row) {
      const room: GameRoom = {
        id: String(row.id),
        name: String(row.name),
        mode: row.mode as BattleMode,
        ownerUsername: String(row.owner_username),
        players: Array.isArray(row.players) ? (row.players as string[]) : [input.ownerUsername],
        createdAt: String(row.created_at),
      };
      const rooms = [room, ...loadRooms().filter((r) => r.id !== room.id)];
      saveRooms(rooms);
      return { ok: true, room, rooms };
    }
  }

  const current = loadRooms();
  const room: GameRoom = {
    id: roomId,
    name: cleanName,
    mode: input.mode,
    passwordHash: hashRoomPassword(cleanPassword),
    ownerUsername: input.ownerUsername,
    createdAt: new Date().toISOString(),
    players: [input.ownerUsername],
  };

  const next = [room, ...current];
  saveRooms(next);
  return { ok: true, room, rooms: next };
}

export async function joinGameRoomAsync(
  roomId: string,
  password: string,
  username: string
): Promise<{ ok: true; room: GameRoom; rooms: GameRoom[] } | { ok: false; error: string }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('join_game_room_rpc', {
      p_room_id: roomId,
      p_password: password,
      p_username: username,
    });

    if (error) {
      return { ok: false, error: `Erro ao validar sala no Supabase: ${error.message}` };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.ok) {
      return { ok: false, error: String(row?.error_message ?? 'Senha incorreta para esta sala.') };
    }

    const room: GameRoom = {
      id: String(row.id),
      name: String(row.name),
      mode: row.mode as BattleMode,
      ownerUsername: String(row.owner_username),
      players: Array.isArray(row.players) ? (row.players as string[]) : [username],
      createdAt: String(row.created_at),
    };
    const rooms = loadRooms().map((r) => (r.id === room.id ? room : r));
    if (!rooms.some((r) => r.id === room.id)) rooms.unshift(room);
    saveRooms(rooms);
    return { ok: true, room, rooms };
  }

  const current = loadRooms();
  const target = current.find((r) => r.id === roomId);
  if (!target) {
    return { ok: false, error: 'Sala não encontrada.' };
  }

  if (target.passwordHash !== hashRoomPassword(password)) {
    return { ok: false, error: 'Senha incorreta para esta sala.' };
  }

  const updatedRoom: GameRoom = {
    ...target,
    players: target.players.includes(username) ? target.players : [...target.players, username],
  };

  const next = current.map((r) => (r.id === roomId ? updatedRoom : r));
  saveRooms(next);
  return { ok: true, room: updatedRoom, rooms: next };
}
