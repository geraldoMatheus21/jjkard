import type { CharacterCard } from '../types/jjk';

export const INITIAL_ROSTER: CharacterCard[] = [
  {
    id: 'maki-zenin',
    name: 'Maki Zenin',
    subtitle: 'Segundo Ano',
    grade: 'Restrição',
    affiliation: 'Tokyo',
    avatarUrl: 'https://pin.it/15HtVqeKj',
    maxHp: 155,
    currentHp: 155,
    maxCe: 10,
    currentCe: 10,
    attack: 29,
    defense: 18,
    inTheZone: false,
    kokusenCooldownTurns: 0,
    utahimeChantTurns: 0,
    isChantingUtahime: false,
    chosoBloodRageBonus: 0,
    statusEffects: [],
    skills: [
      {
        id: 'golpe-fisico-maki',
        name: 'Golpe Físico',
        ceCost: 0,
        damage: 28,
        isKokusenEligible: false,
        cardImageUrl: 'https://pin.it/1c6BVRpEV',
        description: 'Impacto físico direto sem custo de Energia Amaldiçoada.'
      },
      {
        id: 'investida-ferramenta',
        name: 'Investida com Ferramenta',
        ceCost: 0,
        damage: 38,
        isKokusenEligible: false,
        cardImageUrl: 'https://pin.it/3VGgknFPQ',
        description: 'Avanço veloz empunhando ferramenta amaldiçoada.'
      },
      {
        id: 'corte-preciso',
        name: 'Corte Preciso',
        ceCost: 0,
        damage: 46,
        isKokusenEligible: false,
        cardImageUrl: 'https://pin.it/28czMCgBI',
        description: 'Golpe técnico focado em romper a guarda do oponente.'
      }
    ]
  },
  {
    id: 'itadori-yuji',
    name: 'Yuji Itadori',
    subtitle: 'A Morte do Feto Amaldiçoado',
    grade: '2',
    affiliation: 'Tokyo',
    avatarUrl: 'https://pin.it/2rk1FJteP',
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
      {
        id: 'punho-divergente',
        name: 'Punho Divergente',
        ceCost: 10,
        damage: 32,
        isKokusenEligible: true,
        cardImageUrl: 'https://pin.it/19IoOzK4N',
        description: 'Golpe físico com impacto amaldiçoado duplo defasado.'
      },
      {
        id: 'voadora-yuji',
        name: 'Voadora',
        ceCost: 12,
        damage: 35,
        isKokusenEligible: true,
        cardImageUrl: 'https://pin.it/7fKPp6T2T',
        description: 'Investida aérea explosiva de curta distância.'
      },
      {
        id: 'kokusen-zona',
        name: 'Kokusen / Zona',
        ceCost: 25,
        damage: 55,
        isKokusenEligible: true,
        cardImageUrl: 'https://pin.it/6tuMqcZ85',
        description: 'Golpe crítico concentrado com alta chance de entrar na Zona (trava consecutiva).'
      }
    ]
  },
  {
    id: 'megumi-fushiguro',
    name: 'Megumi Fushiguro',
    subtitle: 'Técnica das Dez Sombras',
    grade: '2',
    affiliation: 'Tokyo',
    avatarUrl: 'https://pin.it/2UU3Z7K5r',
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
      {
        id: 'cao-divino-branco',
        name: 'Cão Divino: Branco',
        ceCost: 20,
        damage: 30,
        isKokusenEligible: false,
        cardImageUrl: 'https://pin.it/3wA89FP3h',
        description: 'Invocação ágil de rastreamento e investida rápida.'
      },
      {
        id: 'cao-divino-preto',
        name: 'Cão Divino: Preto',
        ceCost: 20,
        damage: 32,
        isKokusenEligible: false,
        cardImageUrl: 'https://pin.it/2YslIKcXR',
        description: 'Invocação ofensiva de mordida perfurante.'
      },
      {
        id: 'nue',
        name: 'Nue',
        ceCost: 25,
        damage: 38,
        isKokusenEligible: false,
        cardImageUrl: 'https://pin.it/3lqdi9gMb',
        description: 'Ataque aéreo elétrico veloz que desestabiliza o alvo.'
      },
      {
        id: 'gama-sapo',
        name: 'Gama (Sapo)',
        ceCost: 20,
        damage: 25,
        isKokusenEligible: false,
        cardImageUrl: 'https://pin.it/6AM7vc6U2',
        description: 'Restringe o alvo com língua elástica e causa impacto.'
      },
      {
        id: 'orochi-serpente',
        name: 'Orochi (Serpente)',
        ceCost: 25,
        damage: 36,
        isKokusenEligible: false,
        cardImageUrl: 'https://pin.it/4sLNBTWgt',
        description: 'Surge das sombras para imobilizar e esmagar o oponente.'
      },
      {
        id: 'expansao-incompleta',
        name: 'Expansão Incompleta',
        ceCost: 40,
        damage: 58,
        isKokusenEligible: false,
        cardImageUrl: 'https://pin.it/5vemfqpmK',
        description: 'Inunda o terreno com sombras fluidas para ataques múltiplos.'
      }
    ]
  },
  {
    id: 'choso',
    name: 'Choso',
    subtitle: 'Pintura Amaldiçoada Nº 1',
    grade: 'Especial',
    affiliation: 'Feto Amaldicoado',
    avatarUrl: 'https://pin.it/6WU8vMtKM',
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
      {
        id: 'sangue-perfurante',
        name: 'Sangue Perfurante',
        ceCost: 35,
        damage: 60,
        isKokusenEligible: true,
        cardImageUrl: 'https://pin.it/4A8V9Z46e',
        description: 'Disparo linear supersônico de sangue condensado.'
      },
      {
        id: 'mare-escarlate',
        name: 'Maré Escarlate',
        ceCost: 45,
        damage: 72,
        isKokusenEligible: false,
        description: 'Onda expansiva de sangue pressurizado em área.'
      }
    ]
  },
  {
    id: 'utahime-iori',
    name: 'Utahime Iori',
    subtitle: 'Suporte Ritualístico de Kyoto',
    grade: 'Semi-1',
    affiliation: 'Kyoto',
    avatarUrl: 'https://pin.it/1xIvi74F2',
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
      {
        id: 'solo-forbidden',
        name: 'Solo Proibido (5t)',
        ceCost: 40,
        damage: 0,
        heal: 25,
        isKokusenEligible: false,
        description: 'Ritual de 5 turnos sem atacar que amplifica o time ao máximo (apenas em 2v2).'
      },
      {
        id: 'pulso-reforco',
        name: 'Pulso de Reforço',
        ceCost: 20,
        damage: 24,
        isKokusenEligible: false,
        description: 'Golpe defensivo de Kyoto com estabilização de energia.'
      }
    ]
  },
  {
    id: 'eso',
    name: 'Eso',
    subtitle: 'Pintura Amaldiçoada Nº 2',
    grade: 'Especial',
    affiliation: 'Feto Amaldicoado',
    avatarUrl: 'https://pin.it/2v5cHTj8K',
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
      {
        id: 'decomposicao-carmesim',
        name: 'Decomposição Carmesim',
        ceCost: 25,
        damage: 38,
        isKokusenEligible: false,
        description: 'Técnica de podridão que corrói o alvo continuamente.'
      },
      {
        id: 'vinculo-fraterno',
        name: 'Vínculo Fraterno',
        ceCost: 15,
        damage: 28,
        isKokusenEligible: false,
        description: 'Ataque coordenado em sinergia com Kechizu ou Choso.'
      }
    ]
  },
  {
    id: 'kechizu',
    name: 'Kechizu',
    subtitle: 'Pintura Amaldiçoada Nº 3',
    grade: 'Especial',
    affiliation: 'Feto Amaldicoado',
    avatarUrl: 'https://pin.it/Oac14fsU1',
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
      {
        id: 'saliva-corrosiva',
        name: 'Saliva Corrosiva',
        ceCost: 20,
        damage: 32,
        isKokusenEligible: false,
        description: 'Disparo cáustico rápido que reduz a resistência do alvo.'
      },
      {
        id: 'investida-sangrenta',
        name: 'Investida Sangrenta',
        ceCost: 15,
        damage: 30,
        isKokusenEligible: false,
        description: 'Avanço físico pesado de curto alcance.'
      }
    ]
  }
];