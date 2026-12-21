export interface WeaponItemCard {
  id: string;
  name: string;
  category: 'weapon' | 'tool';
  ownerId: string;
  attackBonus: number;
  speedBonus: number;
  antiTechniqueMitigation: number;
  blocksKokusen: boolean;
  description: string;
}

export const TOSAMA_ITEM: WeaponItemCard = {
  id: 'tosama',
  name: 'Tosama',
  category: 'weapon',
  ownerId: 'maki',
  attackBonus: 18,
  speedBonus: 6,
  antiTechniqueMitigation: 0.25,
  blocksKokusen: true,
  description: 'Ferramenta amaldi?oada do deck da Maki. Refor?a golpes f?sicos e corta t?cnicas sem usar EA nem Kokusen.',
};
