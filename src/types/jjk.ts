export type Grade = '4' | '3' | 'Semi-2' | '2' | 'Semi-1' | '1' | 'Especial';
export type Affiliation = 'Tokyo' | 'Kyoto' | 'Maldicao' | 'Feto Amaldicoado';

export interface CardSkill {
  id: string;
  name: string;
  ceCost: number;
  damage: number;
  heal?: number;
  description: string;
  isKokusenEligible?: boolean;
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
  skills: CardSkill[];
  inTheZone: boolean;
  kokusenCooldownTurns: number;
  utahimeChantTurns: number;
  isChantingUtahime: boolean;
  chosoBloodRageBonus: number;
  statusEffects: string[];
}

export interface PlayerProfile {
  id: string;
  username: string;
  victories: number;
  defeats: number;
  selectedTeamIds: string[];
}

export type BattleMode = '1v1' | '2v2';
