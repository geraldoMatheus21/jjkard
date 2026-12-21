import type { BattleMode } from '../types/jjk';

export interface GameRoom {
  id: string;
  name: string;
  mode: BattleMode;
  passwordHash: string;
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

export function createGameRoom(input: {
  name: string;
  mode: BattleMode;
  password: string;
  ownerUsername: string;
}): { ok: true; room: GameRoom; rooms: GameRoom[] } | { ok: false; error: string } {
  const cleanName = input.name.trim();
  const cleanPassword = input.password.trim();

  if (cleanName.length < 3) {
    return { ok: false, error: 'Informe um nome de sala com pelo menos 3 caracteres.' };
  }
  if (cleanPassword.length < 4) {
    return { ok: false, error: 'A senha da sala precisa ter pelo menos 4 caracteres.' };
  }

  const current = loadRooms();
  const room: GameRoom = {
    id: `room-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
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

export function joinGameRoom(
  roomId: string,
  password: string,
  username: string
): { ok: true; room: GameRoom; rooms: GameRoom[] } | { ok: false; error: string } {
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
