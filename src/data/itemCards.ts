export type SorcererGradeLevel = 'Grau 4' | 'Grau 3' | 'Semi-Grau 2' | 'Grau 2' | 'Grau 1' | 'Grau Especial';

export interface ItemCard {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  gradeLevel: SorcererGradeLevel;
  bonusDamage: number;
  category: 'weapon' | 'tool';
  description: string;
}

export const ITEM_CARDS: ItemCard[] = [
  {
    id: 'tosama',
    name: 'Tosama',
    ownerId: 'maki',
    ownerName: 'Maki Zenin',
    gradeLevel: 'Grau 2',
    bonusDamage: 18,
    category: 'weapon',
    description: 'Arma/ferramenta no deck da Maki. Soma dano f?sico direto sem depender de EA nem Kokusen.',
  },
  {
    id: 'ferramenta-padrao-1',
    name: 'Adaga Amaldi?oada Base',
    ownerId: 'yuji',
    ownerName: 'Yuji Itadori',
    gradeLevel: 'Grau 3',
    bonusDamage: 10,
    category: 'tool',
    description: 'Ferramenta de apoio para refor?ar golpes corpo a corpo no deck.',
  },
  {
    id: 'ferramenta-padrao-2',
    name: 'Katana de Conten??o',
    ownerId: 'megumi',
    ownerName: 'Megumi Fushiguro',
    gradeLevel: 'Grau 2',
    bonusDamage: 16,
    category: 'weapon',
    description: 'L?mina auxiliar para manter press?o f?sica junto das sombras.',
  },
];

export function getItemsForOwner(ownerId: string): ItemCard[] {
  return ITEM_CARDS.filter((item) => item.ownerId.toLowerCase() === ownerId.toLowerCase());
}

export function attachOwnerItems<
  T extends { id?: string; name?: string; card?: { id?: string; name?: string }; items?: unknown[] }
>(entries: T[]): T[] {
  return entries.map((entry) => {
    const ownerId = entry.card?.id ?? entry.id ?? '';
    const carried = getItemsForOwner(ownerId);
    return carried.length > 0 ? { ...entry, items: carried } : entry;
  });
}
