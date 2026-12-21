import type { BoardItem, CharacterCard, DeckActionCard } from '../types/jjk';
import { ensureUniversalCombatLoadout } from './battleRules';

export interface PactOffer {
  id: string;
  name: string;
  effectSummary: string;
  ceDelta: number;
  attackDelta: number;
  hpDelta: number;
}

export interface PlayerDeckBundle {
  deckId: string;
  owner: CharacterCard;
  cards: DeckActionCard[];
  totalDamage: number;
  totalCeCost: number;
  attributeSummary: {
    hp: number;
    maxCe: number;
    attack: number;
    defense: number;
    control: number;
    specialDefense: number;
  };
}

export function buildDeckFromTeam(team: CharacterCard[]): DeckActionCard[] {
  const deck: DeckActionCard[] = [];

  for (const rawCard of team) {
    const card = ensureUniversalCombatLoadout(rawCard);
    for (const skill of card.skills) {
      deck.push({
        id: `${card.id}__${skill.id}`,
        ownerId: card.id,
        ownerName: card.name,
        name: skill.name,
        kind: 'technique',
        imageUrl: skill.imageUrl ?? skill.cardImageUrl ?? card.imageUrl ?? card.avatarUrl,
        ceCost: skill.ceCost,
        damage: skill.damage,
        heal: skill.heal,
        isKokusenEligible: skill.isKokusenEligible,
        accentColor: skill.isKokusenEligible ? '#38bdf8' : '#a78bfa',
        description: skill.description,
      });
    }
  }

  return deck;
}

export function buildAllRosterDeckBundles(roster: CharacterCard[]): PlayerDeckBundle[] {
  return roster.map((char) => {
    const cards = buildDeckFromTeam([char]);
    const totalDamage = cards.reduce((acc, c) => acc + c.damage, 0);
    const totalCeCost = cards.reduce((acc, c) => acc + c.ceCost, 0);

    return {
      deckId: `deck-${char.id}`,
      owner: char,
      cards,
      totalDamage,
      totalCeCost,
      attributeSummary: {
        hp: char.maxHp,
        maxCe: char.maxCe,
        attack: char.attack,
        defense: char.defense,
        control: char.control,
        specialDefense: char.specialDefense,
      },
    };
  });
}

export function dealRandomDecks(
  roster: CharacterCard[],
  count: number
): CharacterCard[] {
  const pool = roster.map((card) => structuredClone(card));

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, Math.min(count, pool.length));
}

export function rollTwoTurnReward(
  turn: number,
  roll: number = Math.random()
): { kind: 'item' | 'pact'; item?: BoardItem; pact?: PactOffer } | null {
  if (turn <= 0 || turn % 2 !== 0) return null;

  const isPact = roll >= 0.5;
  if (isPact) {
    const pacts: PactOffer[] = [
      {
        id: `pact-overclock-${turn}`,
        name: 'Pacto: Sobrecarga de EA',
        effectSummary: '+20 EA imediata, -15 HP no portador.',
        ceDelta: 20,
        attackDelta: 0,
        hpDelta: -15,
      },
      {
        id: `pact-edge-${turn}`,
        name: 'Pacto: Lâmina Sem Restrição',
        effectSummary: '+8 ATQ, -10 EA máxima.',
        ceDelta: -10,
        attackDelta: 8,
        hpDelta: 0,
      },
    ];
    return { kind: 'pact', pact: pacts[turn % pacts.length] };
  }

  const items: BoardItem[] = [
    {
      id: `item-talisman-${turn}`,
      name: 'Talismã de Contenção',
      slotType: 'talisman',
      effectSummary: '+2 Controle ao equipar.',
    },
    {
      id: `item-relic-${turn}`,
      name: 'Relíquia da Barreira',
      slotType: 'relic',
      effectSummary: '+4 Defesa ao equipar.',
    },
    {
      id: `item-elixir-${turn}`,
      name: 'Elixir Residual',
      slotType: 'consumable',
      effectSummary: '+25 EA atual ao equipar.',
    },
  ];
  return { kind: 'item', item: items[turn % items.length] };
}

export interface DeckState {
  drawPile: DeckActionCard[];
  hand: DeckActionCard[];
  discardPile: DeckActionCard[];
}

export function createInitialDeckState(
  team: CharacterCard[],
  initialHandSize: number = 4,
  roll: number = Math.random()
): DeckState {
  const fullDeck = buildDeckFromTeam(team);
  const shuffled = [...fullDeck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(((roll * (i + 1) * 9301 + 49297) % 233280) / 233280 * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const hand = shuffled.slice(0, Math.min(initialHandSize, shuffled.length));
  const drawPile = shuffled.slice(hand.length);

  return {
    drawPile,
    hand,
    discardPile: [],
  };
}

export interface DrawResult {
  state: DeckState;
  recycled: boolean;
}

export function drawFromDeck(
  state: DeckState,
  count: number = 1,
  roll: number = Math.random()
): DrawResult {
  let drawPile = [...state.drawPile];
  let discardPile = [...state.discardPile];
  const hand = [...state.hand];
  let recycled = false;

  for (let i = 0; i < count; i++) {
    if (drawPile.length === 0) {
      if (discardPile.length === 0) break;
      drawPile = [...discardPile];
      for (let k = drawPile.length - 1; k > 0; k--) {
        const j = Math.floor(((roll * (k + 1) * 7919 + 104729) % 233280) / 233280 * (k + 1));
        [drawPile[k], drawPile[j]] = [drawPile[j], drawPile[k]];
      }
      discardPile = [];
      recycled = true;
    }

    const nextCard = drawPile.shift();
    if (nextCard) {
      hand.push(nextCard);
    }
  }

  return {
    state: { drawPile, hand, discardPile },
    recycled,
  };
}

export function consumeCardFromHand(state: DeckState, cardIdOrIndex: string): DeckState {
  const numericIdx = Number(cardIdOrIndex);
  const index =
    Number.isInteger(numericIdx) && numericIdx >= 0 && numericIdx < state.hand.length
      ? numericIdx
      : state.hand.findIndex((c) => c.id === cardIdOrIndex);
  if (index === -1) return state;

  const [playedCard] = state.hand.splice(index, 1);
  return {
    drawPile: [...state.drawPile],
    hand: [...state.hand],
    discardPile: playedCard ? [...state.discardPile, playedCard] : [...state.discardPile],
  };
}
