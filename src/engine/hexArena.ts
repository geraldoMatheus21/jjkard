import type { BattleMode } from '../types/jjk';

export type ArenaMode = BattleMode | 'culling-game';

export interface HexCoord {
  r: number;
  c: number;
}

export interface HexCombatant {
  characterId: string;
  name: string;
  hp: number;
  ce: number;
  attack: number;
  coord: HexCoord;
  moveRange: number;
  isMarked: boolean;
  alliedIds: string[];
}

export interface HexBoardConfig {
  maxPlayers: number;
  rows: number;
  cols: number;
  baseAttackRange: number;
}

export function getHexBoardConfig(mode: ArenaMode, playerCount = 2): HexBoardConfig {
  if (mode === 'culling-game') {
    const count = Math.max(2, Math.min(6, playerCount));
    return {
      maxPlayers: 6,
      rows: count <= 3 ? 5 : 6,
      cols: count <= 3 ? 7 : 9,
      baseAttackRange: 1,
    };
  }
  if (mode === '1v1') return { maxPlayers: 2, rows: 3, cols: 5, baseAttackRange: 1 };
  if (mode === '2v2') return { maxPlayers: 4, rows: 5, cols: 7, baseAttackRange: 2 };
  return { maxPlayers: 6, rows: 6, cols: 9, baseAttackRange: 2 };
}

export function hexKey(coord: HexCoord): string {
  return `${coord.r}:${coord.c}`;
}

export function offsetToCube(coord: HexCoord): { x: number; y: number; z: number } {
  const x = coord.c - (coord.r - (coord.r & 1)) / 2;
  const z = coord.r;
  const y = -x - z;
  return { x, y, z };
}

export function hexDistance(a: HexCoord, b: HexCoord): number {
  const ca = offsetToCube(a);
  const cb = offsetToCube(b);
  return Math.max(Math.abs(ca.x - cb.x), Math.abs(ca.y - cb.y), Math.abs(ca.z - cb.z));
}

export function canMoveOnHex(
  unit: HexCombatant,
  target: HexCoord,
  occupiedKeys: Set<string>
): boolean {
  if (unit.isMarked) return false;
  if (occupiedKeys.has(hexKey(target))) return false;
  return hexDistance(unit.coord, target) <= unit.moveRange;
}

export function canAttackOnHex(
  attacker: HexCombatant,
  defender: HexCombatant,
  skillRange: number
): boolean {
  if (attacker.characterId === defender.characterId) return false;
  if (attacker.alliedIds.includes(defender.characterId)) return false;
  return hexDistance(attacker.coord, defender.coord) <= skillRange;
}

export function toggleAlliance(
  combatants: HexCombatant[],
  actorId: string,
  targetId: string
): HexCombatant[] {
  if (actorId === targetId) return combatants;
  const actor = combatants.find((c) => c.characterId === actorId);
  const alreadyAllied = Boolean(actor?.alliedIds.includes(targetId));

  return combatants.map((unit) => {
    if (unit.characterId !== actorId && unit.characterId !== targetId) return unit;
    const otherId = unit.characterId === actorId ? targetId : actorId;
    const nextAllies = alreadyAllied
      ? unit.alliedIds.filter((id) => id !== otherId)
      : Array.from(new Set([...unit.alliedIds, otherId]));
    return { ...unit, alliedIds: nextAllies };
  });
}

export function buildInitialHexCombatants(
  players: Array<{
    id: string;
    name: string;
    hp?: number;
    ce?: number;
    attack?: number;
    moveRange?: number;
    isMarked?: boolean;
  }>,
  mode: ArenaMode
): HexCombatant[] {
  const capped = players.slice(0, mode === 'culling-game' ? 6 : getHexBoardConfig(mode, players.length).maxPlayers);
  const cfg = getHexBoardConfig(mode, capped.length);
  const anchors: HexCoord[] = [
    { r: 0, c: 1 },
    { r: cfg.rows - 1, c: Math.max(1, cfg.cols - 2) },
    { r: 0, c: Math.max(1, cfg.cols - 2) },
    { r: cfg.rows - 1, c: 1 },
    { r: Math.floor(cfg.rows / 2), c: 0 },
    { r: Math.floor(cfg.rows / 2), c: cfg.cols - 1 },
  ];

  return capped.map((p, idx) => ({
    characterId: p.id,
    name: p.name,
    hp: p.hp ?? 100,
    ce: p.ce ?? 50,
    attack: p.attack ?? 20,
    coord: anchors[idx] ?? { r: 0, c: 0 },
    moveRange: p.moveRange ?? 2,
    isMarked: Boolean(p.isMarked),
    alliedIds: [],
  }));
}
