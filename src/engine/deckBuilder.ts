import type { CharacterCard, DeckActionCard } from '../types/jjk';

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
