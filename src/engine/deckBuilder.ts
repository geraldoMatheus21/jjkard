import type { BoardItem, CharacterCard, DeckActionCard } from '../types/jjk';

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
  count: number,
  roll: number = Math.random()
): CharacterCard[] {
  const pool = roster.map((c) => structuredClone(c));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(((roll * (i + 1) * 9301 + 49297) % 233280) / 233280 * (i + 1));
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
