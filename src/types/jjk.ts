export type BattleMode = '1v1' | '2v2' | '5v5';

export type Affiliation = 'Tokyo' | 'Kyoto' | 'Maldicao' | 'Feto Amaldicoado';

export type CardKind = 'character' | 'technique' | 'equipment';

export interface DeckActionCard {
  id: string;
  ownerId: string; // ID do personagem dono ou 'universal'
  ownerName: string;
  name: string;
  kind: 'technique' | 'equipment';
  imageUrl?: string; // Espaço para arte/imagem da carta de golpe ou equipamento
  ceCost: number;
  damage: number;
  heal?: number;
  isKokusenEligible: boolean;
  accentColor: string;
  description: string;
}

export interface BoardItem {
  id: string;
  name: string;
  slotType: 'talisman' | 'consumable' | 'relic';
  imageUrl?: string;
  effectSummary: string;
}

export interface Skill {
  id: string;
  name: string;
  ceCost: number;
  damage: number;
  heal?: number;
  imageUrl?: string; // Espaço para arte do golpe ao gerar carta do deck
  isKokusenEligible: boolean;
  description: string;
}

export type CardSkill = Skill;

export interface CharacterCard {
  zoneTurnsRemaining?: number;
  domainBurnoutTurns?: number;
  id: string;
  name: string;
  grade: string;
  affiliation: Affiliation | string;
  accentColor?: string;
  imageUrl?: string; // Espaço para retrato/arte do personagem
  maxHp: number;
  currentHp: number;
  maxCe: number;
  currentCe: number;
  attack: number;
  defense: number;
  control: number;
  specialDefense: number;
  usesCeMitigation: boolean;
  inTheZone: boolean;
  kokusenCooldownTurns: number;
  utahimeChantTurns: number;
  isChantingUtahime: boolean;
  chosoBloodRageBonus: number;
  equippedItems: BoardItem[];
  statusEffects: string[];
  skills: Skill[];
}

export interface BoardSlot {
  index: 0 | 1 | 2 | 3 | 4;
  occupant: CharacterCard | null;
  deployedAtTurn: number | null;
}

export interface PlayerProfile {
  id: string;
  username: string;
  avatarUrl?: string;
  profileAccent?: string;
  createdAt?: string;
  role?: 'player' | 'admin';
  selectedTeamIds: string[];
  selectedDeckCardIds?: string[];
  victories: number;
  defeats: number;
}
