export type SorcererGradeLevel =
  | 'Grau 4'
  | 'Grau 3'
  | 'Semi-Grau 2'
  | 'Grau 2'
  | 'Grau 1'
  | 'Grau Especial';

export interface ItemCard {
  id: string;
  name: string;
  gradeLevel: SorcererGradeLevel;
  bonusDamage: number;
  category: 'weapon' | 'tool';
  description: string;
  deckOwnerIds?: string[];
}

export const ITEM_CARDS: ItemCard[] = [
  {
    id: 'tosama',
    name: 'Tosama',
    gradeLevel: 'Grau 2',
    bonusDamage: 18,
    category: 'weapon',
    description: 'Arma/ferramenta f?sica. Soma dano direto sem depender de EA nem Kokusen.',
    deckOwnerIds: ['maki'],
  },
  {
    id: 'ferramenta-padrao-1',
    name: 'Adaga Amaldi?oada Base',
    gradeLevel: 'Grau 3',
    bonusDamage: 10,
    category: 'tool',
    description: 'Ferramenta de apoio para refor?ar golpes corpo a corpo.',
    deckOwnerIds: ['yuji'],
  },
  {
    id: 'ferramenta-padrao-2',
    name: 'Katana de Conten??o',
    gradeLevel: 'Grau 2',
    bonusDamage: 16,
    category: 'weapon',
    description: 'L?mina auxiliar para manter press?o f?sica no combate.',
    deckOwnerIds: ['megumi'],
  },
];

const GRADE_WEIGHT: Record<SorcererGradeLevel, number> = {
  'Grau 4': 35,
  'Grau 3': 28,
  'Semi-Grau 2': 16,
  'Grau 2': 12,
  'Grau 1': 6,
  'Grau Especial': 3,
};

export function getItemsForOwner(ownerId: string): ItemCard[] {
  const norm = (ownerId ?? '').toLowerCase().trim();
  if (!norm) return [];
  return ITEM_CARDS.filter((item) =>
    (item.deckOwnerIds ?? []).some((id) => {
      const target = id.toLowerCase();
      return norm === target || norm.startsWith(`${target}-`);
    })
  );
}

export function attachOwnerItems<
  T extends { id?: string; card?: { id?: string }; items?: ItemCard[] }
>(entries: T[]): T[] {
  return entries.map((entry) => {
    const ownerId = entry.card?.id ?? entry.id ?? '';
    const carried = getItemsForOwner(ownerId);
    return carried.length > 0 ? { ...entry, items: carried } : entry;
  });
}

export function rollBattleItemDrop(pool: ItemCard[] = ITEM_CARDS): ItemCard | null {
  if (!pool.length) return null;
  const totalWeight = pool.reduce((acc, item) => acc + GRADE_WEIGHT[item.gradeLevel], 0);
  let cursor = Math.random() * totalWeight;
  for (const item of pool) {
    cursor -= GRADE_WEIGHT[item.gradeLevel];
    if (cursor <= 0) return item;
  }
  return pool[pool.length - 1];
}
