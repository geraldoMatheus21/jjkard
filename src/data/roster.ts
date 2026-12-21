import type { CharacterCard } from '../types/jjk';

export const INITIAL_ROSTER: CharacterCard[] = [
  {
    id: 'itadori-yuji',
    name: 'Yuji Itadori',
    grade: '1',
    affiliation: 'Tokyo',
    maxHp: 180,
    currentHp: 180,
    maxCe: 60,
    currentCe: 60,
    attack: 26,
    defense: 16,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'punch', name: 'Soco Imbuído de CE', ceCost: 10, damage: 32, isKokusenEligible: true, description: 'Golpe físico com impacto amaldiçoado divergente.' },
      { id: 'manji-kick', name: 'Chute Manji', ceCost: 18, damage: 45, isKokusenEligible: true, description: 'Chute acrobático de altíssima força bruta.' }
    ]
  },
  {
    id: 'megumi-fushiguro',
    name: 'Megumi Fushiguro',
    grade: '2',
    affiliation: 'Tokyo',
    maxHp: 145,
    currentHp: 145,
    maxCe: 90,
    currentCe: 90,
    attack: 19,
    defense: 14,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'nue', name: 'Nue (Shikigami)', ceCost: 25, damage: 38, isKokusenEligible: false, description: 'Ataque aéreo elétrico veloz.' },
      { id: 'toad', name: 'Gama (Sapo)', ceCost: 20, damage: 25, isKokusenEligible: false, description: 'Restringe o alvo com língua elástica e causa impacto.' }
    ]
  },
  {
    id: 'nobara-kugisaki',
    name: 'Nobara Kugisaki',
    grade: '3',
    affiliation: 'Tokyo',
    maxHp: 130,
    currentHp: 130,
    maxCe: 75,
    currentCe: 75,
    attack: 21,
    defense: 12,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'kanzashi', name: 'Grampo (Kanzashi)', ceCost: 20, damage: 40, isKokusenEligible: true, description: 'Detona pregos amaldiçoados cravados no alvo.' },
      { id: 'hairpin', name: 'Ressonância', ceCost: 35, damage: 55, isKokusenEligible: false, description: 'Atinge a essência vital do oponente através do boneco de palha.' }
    ]
  },
  {
    id: 'satoru-gojo',
    name: 'Satoru Gojo',
    grade: 'Especial',
    affiliation: 'Tokyo',
    maxHp: 300,
    currentHp: 300,
    maxCe: 250,
    currentCe: 250,
    attack: 50,
    defense: 40,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'blue', name: 'Mugenzanso: Azul', ceCost: 40, damage: 70, isKokusenEligible: false, description: 'Cria um vórtice gravitacional implosivo.' },
      { id: 'red', name: 'Inversão: Vermelho', ceCost: 60, damage: 100, isKokusenEligible: false, description: 'Explosão repulsiva divergente massiva.' }
    ]
  },
  {
    id: 'aoi-todo',
    name: 'Aoi Todo',
    grade: '1',
    affiliation: 'Kyoto',
    maxHp: 190,
    currentHp: 190,
    maxCe: 80,
    currentCe: 80,
    attack: 27,
    defense: 18,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'boogie-woogie', name: 'Boogie Woogie Smash', ceCost: 25, damage: 42, isKokusenEligible: true, description: 'Palma de desorientação seguida de golpe demolidor.' }
    ]
  },
  {
    id: 'kento-nanami',
    name: 'Kento Nanami',
    grade: '1',
    affiliation: 'Tokyo',
    maxHp: 175,
    currentHp: 175,
    maxCe: 85,
    currentCe: 85,
    attack: 28,
    defense: 17,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'ratio-technique', name: 'Técnica de Proporção (7:3)', ceCost: 20, damage: 50, isKokusenEligible: true, description: 'Cria forçadamente uma linha de fraqueza crítica.' }
    ]
  },
  {
    id: 'utahime-iori',
    name: 'Utahime Iori',
    grade: 'Semi-1',
    affiliation: 'Kyoto',
    maxHp: 140,
    currentHp: 140,
    maxCe: 120,
    currentCe: 120,
    attack: 14,
    defense: 15,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'solo-forbidden', name: 'Ritual Solo Proibido', ceCost: 40, damage: 0, heal: 25, isKokusenEligible: false, description: 'Dança e cântico de amplificação de 5 turnos. Apenas em 2v2.' }
    ]
  },
  {
    id: 'choso',
    name: 'Choso',
    grade: 'Especial',
    affiliation: 'Feto Amaldicoado',
    maxHp: 210,
    currentHp: 210,
    maxCe: 110,
    currentCe: 110,
    attack: 30,
    defense: 20,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'blood-manipulation', name: 'Manipulação de Sangue: Piercing Blood', ceCost: 35, damage: 60, isKokusenEligible: true, description: 'Disparo de alta pressão de sangue condensado.' }
    ]
  },
  {
    id: 'eso',
    name: 'Eso',
    grade: 'Especial',
    affiliation: 'Feto Amaldicoado',
    maxHp: 160,
    currentHp: 160,
    maxCe: 80,
    currentCe: 80,
    attack: 24,
    defense: 15,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'decay', name: 'Degeneração (Decay)', ceCost: 25, damage: 35, isKokusenEligible: false, description: 'Corrói a carne inimiga através de sangue corrosivo.' }
    ]
  },
  {
    id: 'kechizu',
    name: 'Kechizu',
    grade: 'Especial',
    affiliation: 'Feto Amaldicoado',
    maxHp: 150,
    currentHp: 150,
    maxCe: 70,
    currentCe: 70,
    attack: 22,
    defense: 14,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'blood-spray', name: 'Borrifada Corrosiva', ceCost: 20, damage: 30, isKokusenEligible: false, description: 'Vômito amaldiçoado cáustico de alcance rápido.' }
    ]
  },
  {
    id: 'hanami',
    name: 'Hanami',
    grade: 'Especial',
    affiliation: 'Maldicao',
    maxHp: 240,
    currentHp: 240,
    maxCe: 100,
    currentCe: 100,
    attack: 25,
    defense: 25,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'disaster-plant', name: 'Plantas Amaldiçoadas', ceCost: 30, damage: 45, isKokusenEligible: false, description: 'Raízes vorazes que drenam energia e machucam.' }
    ]
  },
  {
    id: 'mahito',
    name: 'Mahito',
    grade: 'Especial',
    affiliation: 'Maldicao',
    maxHp: 220,
    currentHp: 220,
    maxCe: 130,
    currentCe: 130,
    attack: 29,
    defense: 18,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      { id: 'idle-transfiguration', name: 'Transfiguração Ociosa', ceCost: 35, damage: 55, isKokusenEligible: true, description: 'Deforma a alma e despedaça o recipiente carnal.' }
    ]
  }
];
