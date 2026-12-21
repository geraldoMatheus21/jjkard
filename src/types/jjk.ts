export type Grade = '4' | '3' | 'Semi-2' | '2' | 'Semi-1' | '1' | 'Especial';
export type Affiliation = 'Tokyo' | 'Kyoto' | 'Maldicao' | 'Feto Amaldicoado';
export type BattleMode = '1v1' | '2v2' | '5v5';

export interface CardSkill {
  id: string;
  name: string;
  ceCost: number;
  damage: number;
  heal?: number;
  description: string;
  isKokusenEligible?: boolean;
}

export interface BoardItem {
  id: string;
  name: string;
  slotType: 'consumable' | 'relic' | 'talisman';
  effectSummary: string;
}

export interface BoardSlot {
  index: 0 | 1 | 2 | 3 | 4;
  occupant: CharacterCard | null;
  deployedAtTurn: number | null;
}

export interface CharacterCard {
  id: string;
  name: string;
  grade: Grade;
  affiliation: Affiliation;
  maxHp: number;
  currentHp: number;
  maxCe: number;
  currentCe: number;
  attack: number;
  defense: number;
  control: number;
  specialDefense: number;
  usesCeMitigation: boolean;
  skills: CardSkill[];
  inTheZone: boolean;
  kokusenCooldownTurns: number;
  utahimeChantTurns: number;
  isChantingUtahime: boolean;
  chosoBloodRageBonus: number;
  equippedItems: BoardItem[];
  statusEffects: string[];
}

export interface PlayerProfile {
  id: string;
  username: string;
  victories: number;
  defeats: number;
  selectedTeamIds: string[];
}


