export type Grade = '4' | '3' | 'Semi-2' | '2' | 'Semi-1' | '1' | 'Especial' | 'Restrição';

export type Affiliation = 'Tokyo' | 'Kyoto' | 'Maldicao' | 'Feto Amaldicoado';

export interface CardSkill {
  id: string;
  name: string;
  ceCost: number;
  damage: number;
  heal?: number;
  description: string;
  isKokusenEligible?: boolean;
  cardImageUrl?: string;
  imageUrl?: string;
}

export interface BoardItem {
  id: string;
  name: string;
  slotType: 'talisman' | 'consumable' | 'relic';
  effectSummary: string;
  imageUrl?: string;
}

export interface BoardSlot {
  index: number;
  occupant: CharacterCard | null;
  deployedAtTurn: number | null;
}

export interface CharacterCard {
  id: string;
  name: string;
  subtitle?: string;
  grade: Grade;
  affiliation: Affiliation;
  avatarUrl: string;
  imageUrl?: string;
  maxHp: number;
  currentHp: number;
  maxCe: number;
  currentCe: number;
  attack: number;
  defense: number;
  control?: number;
  specialDefense?: number;
  equippedItems?: BoardItem[];
  archetype?: string;
  zoneTurnsRemaining?: number;
  usesCeMitigation?: boolean;
  skills: CardSkill[];
  inTheZone: boolean;
  kokusenCooldownTurns: number;
  utahimeChantTurns: number;
  isChantingUtahime: boolean;
  chosoBloodRageBonus: number;
  statusEffects: string[];
}

export interface DeckActionCard {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  kind: 'technique' | 'equipment';
  imageUrl?: string;
  ceCost: number;
  damage: number;
  heal?: number;
  isKokusenEligible?: boolean;
  accentColor: string;
  description: string;
}

export interface PlayerProfile {
  id: string;
  username: string;
  role: 'admin' | 'player';
  createdAt?: string;
  avatarUrl?: string;
  profileAccent?: string;
  banned?: boolean;
  victories: number;
  defeats: number;
  selectedTeamIds: string[];
  selectedDeckCardIds?: string[];
}

export type BattleMode = '1v1' | '2v2' | '5v5';