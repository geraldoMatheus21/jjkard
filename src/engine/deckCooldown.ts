import type { CharacterCard, DeckActionCard } from '../types/jjk';
import { buildDeckFromTeam } from './deckBuilder';

export interface DeckCardWithCooldown extends DeckActionCard {
  cooldownMax: number;
  cooldownRemaining: number;
  slotType: 'technique' | 'equipment';
}

export interface CharacterDeckSheet {
  characterId: string;
  characterName: string;
  team: 'player' | 'enemy';
  defeated: boolean;
  hp: number;
  maxHp: number;
  ce: number;
  maxCe: number;
  techniques: DeckCardWithCooldown[];
  equipment: DeckCardWithCooldown[];
}

export type CooldownMap = Record<string, Record<string, number>>;

export function computeBaseCooldown(card: DeckActionCard): number {
  if (card.isKokusenEligible) return 3;
  if (card.damage >= 35) return 3;
  if (card.ceCost >= 25) return 2;
  if (card.heal && card.heal > 0) return 2;
  return 1;
}

export function buildCharacterDeckSheet(
  character: CharacterCard,
  team: 'player' | 'enemy',
  cooldowns: CooldownMap
): CharacterDeckSheet {
  const deckCards: DeckActionCard[] = buildDeckFromTeam([character]);
  const charCooldowns = cooldowns[character.id] ?? {};

  const mapCard = (card: DeckActionCard, slotType: 'technique' | 'equipment'): DeckCardWithCooldown => {
    const cooldownMax = slotType === 'equipment' ? 0 : computeBaseCooldown(card);
    const cooldownRemaining = Math.max(0, charCooldowns[card.id] ?? 0);
    return {
      ...card,
      cooldownMax,
      cooldownRemaining,
      slotType,
    };
  };

  const equipmentCards = deckCards.filter(
    (c) => (c.heal ?? 0) > 0 || /manto|arma|ferramenta|equip/i.test(`${c.name} ${c.description}`)
  );
  const techniqueCards = deckCards.filter((c) => !equipmentCards.some((eq) => eq.id === c.id));

  return {
    characterId: character.id,
    characterName: character.name,
    team,
    defeated: character.currentHp <= 0,
    hp: Math.max(0, character.currentHp),
    maxHp: character.maxHp,
    ce: character.currentCe,
    maxCe: character.maxCe,
    techniques: (techniqueCards.length > 0 ? techniqueCards : deckCards).map((c) =>
      mapCard(c, 'technique')
    ),
    equipment: equipmentCards.map((c) => mapCard(c, 'equipment')),
  };
}

export function tickCooldowns(cooldowns: CooldownMap): CooldownMap {
  const next: CooldownMap = {};
  for (const [charId, cards] of Object.entries(cooldowns)) {
    const updated: Record<string, number> = {};
    for (const [cardId, remaining] of Object.entries(cards)) {
      if (remaining > 1) {
        updated[cardId] = remaining - 1;
      }
    }
    if (Object.keys(updated).length > 0) {
      next[charId] = updated;
    }
  }
  return next;
}

export function setCardCooldown(
  cooldowns: CooldownMap,
  characterId: string,
  cardId: string,
  turns: number
): CooldownMap {
  if (turns <= 0) return cooldowns;
  return {
    ...cooldowns,
    [characterId]: {
      ...(cooldowns[characterId] ?? {}),
      [cardId]: turns,
    },
  };
}
