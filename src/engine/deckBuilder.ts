import type { CharacterCard, DeckActionCard } from '../types/jjk';

export interface DeckState {
  drawPile: DeckActionCard[];
  hand: DeckActionCard[];
  discardPile: DeckActionCard[];
}

export function buildDeckFromTeam(team: CharacterCard[]): DeckActionCard[] {
  const deck: DeckActionCard[] = [];

  for (const card of team) {
    for (const skill of card.skills) {
      deck.push({
        id: `${card.id}__${skill.id}`,
        ownerId: card.id,
        ownerName: card.name,
        name: skill.name,
        kind: 'technique',
        imageUrl: skill.imageUrl ?? card.imageUrl,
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

export function shuffleCards<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createInitialDeckState(team: CharacterCard[], initialHandSize = 4): DeckState {
  const built = shuffleCards(buildDeckFromTeam(team));
  return drawFromDeck({ drawPile: built, hand: [], discardPile: [] }, initialHandSize).state;
}

export function drawFromDeck(state: DeckState, count: number): {
  state: DeckState;
  recycled: boolean;
} {
  let drawPile = [...state.drawPile];
  const hand = [...state.hand];
  let discardPile = [...state.discardPile];
  let recycled = false;

  for (let i = 0; i < count; i++) {
    if (drawPile.length === 0) {
      if (discardPile.length === 0) break;
      drawPile = shuffleCards(discardPile);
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

export function consumeCardFromHand(
  state: DeckState,
  cardInstanceKey: string
): DeckState {
  const idx = state.hand.findIndex((_, i) => `${i}` === cardInstanceKey || state.hand[i].id === cardInstanceKey);
  if (idx === -1) return state;
  const hand = [...state.hand];
  const [played] = hand.splice(idx, 1);
  return {
    ...state,
    hand,
    discardPile: played ? [...state.discardPile, played] : state.discardPile,
  };
}
