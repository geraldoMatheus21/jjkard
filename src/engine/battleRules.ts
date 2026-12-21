import { getItemsForOwner } from '../data/itemCards';
import { applyHeavenlyRestrictionMitigation, isHeavenlyRestriction } from './heavenlyRestriction';
 import type { CharacterCard, BattleMode, CardSkill, BoardItem, BoardSlot } from '../types/jjk';

export interface ActionOutcome {
  damageDealt: number;
  ceMitigated: number;
  isKokusen: boolean;
  logMessages: string[];
  updatedAttacker: CharacterCard;
  updatedDefender: CharacterCard;
}

export const BOARD_ITEM_POOL: BoardItem[] = [
  { id: 'item-cursed-talisman', name: 'Talismã de Contenção', slotType: 'talisman', effectSummary: 'Reforça o controle defensivo na próxima troca.' },
  { id: 'item-elixir-ce', name: 'Frasco de Fluxo Residual', slotType: 'consumable', effectSummary: 'Recupera reserva de EA em campo.' },
  { id: 'item-binding-seal', name: 'Selo de Cortina', slotType: 'relic', effectSummary: 'Estabiliza a linha em confrontos múltiplos.' },
];

export function modeSlotCap(mode: BattleMode): number {
  if (mode === '1v1') return 1;
  if (mode === '2v2') return 2;
  return 5;
}

export function createEmptyBoardSlots(): BoardSlot[] {
  return [0, 1, 2, 3, 4].map((index) => ({
    index: index as 0 | 1 | 2 | 3 | 4,
    occupant: null,
    deployedAtTurn: null,
  }));
}

export function shouldGrantTurnItem(turn: number): boolean {
  return turn > 0 && turn % 2 === 1;
}

export function grantAlternatingItem(inventory: BoardItem[], turn: number): BoardItem[] {
  if (!shouldGrantTurnItem(turn)) return inventory;
  const item = BOARD_ITEM_POOL[(turn - 1) % BOARD_ITEM_POOL.length];
  return [...inventory, item];
}

export function canTargetDefender(defender: CharacterCard): boolean {
  return defender.currentHp > 0;
}

export function computeControlMitigation(controlScore: number, rawDamage: number): number {
  const ratio = Math.min(0.6, Math.max(0, controlScore * 0.04));
  return Math.round(rawDamage * (1 - ratio));
}

export function executeAttack(
  attacker: CharacterCard,
  defender: CharacterCard,
  skill: CardSkill,
  rng: () => number = Math.random
): ActionOutcome {
  const logs: string[] = [];
  const currentAttacker: CharacterCard = { ...attacker };
  const currentDefender: CharacterCard = { ...defender };

  if (currentAttacker.currentHp <= 0) {
    logs.push(`${currentAttacker.name} está abatido e não pode agir.`);
    return { damageDealt: 0, ceMitigated: 0, isKokusen: false, logMessages: logs, updatedAttacker: currentAttacker, updatedDefender: currentDefender };
  }

  if (!canTargetDefender(currentDefender)) {
    logs.push(`${currentDefender.name} já foi expurgado e não pode ser alvo.`);
    return { damageDealt: 0, ceMitigated: 0, isKokusen: false, logMessages: logs, updatedAttacker: currentAttacker, updatedDefender: currentDefender };
  }

  if (currentAttacker.currentCe < skill.ceCost) {
    logs.push(`${currentAttacker.name} tentou usar ${skill.name}, mas não possui Energia Amaldiçoada suficiente!`);
    return { damageDealt: 0, ceMitigated: 0, isKokusen: false, logMessages: logs, updatedAttacker: currentAttacker, updatedDefender: currentDefender };
  }

  currentAttacker.currentCe = Math.max(0, currentAttacker.currentCe - skill.ceCost);
  const equippedBonusDamage = getItemsForOwner(currentAttacker.id).reduce(
    (sum, item) => sum + (item.bonusDamage ?? 0),
    0
  );
  let baseDamage = skill.damage + currentAttacker.attack + currentAttacker.chosoBloodRageBonus + equippedBonusDamage;

  if (currentAttacker.inTheZone) {
    baseDamage = Math.round(baseDamage * 1.5);
    logs.push(`⚡ ${currentAttacker.name} está na 'Zona' e amplia massivamente o impacto do golpe!`);
  }

  let isKokusen = false;
  if (skill.isKokusenEligible && currentAttacker.kokusenCooldownTurns === 0 && rng() <= 0.25) {
    isKokusen = true;
    baseDamage = Math.round(baseDamage * 2.5);
    currentAttacker.inTheZone = true;
    currentAttacker.kokusenCooldownTurns = 2;
    logs.push(`💥 KOKUSEN! ${currentAttacker.name} atinge um golpe perfeito!`);
  }

  const afterDefense = Math.max(5, baseDamage - Math.round(currentDefender.defense * 0.4));
  let mitigatedDamage: number;
  let absorbedByCe = 0;

  if (currentDefender.usesCeMitigation && currentDefender.currentCe > 0) {
    mitigatedDamage = computeControlMitigation(currentDefender.control ?? 0, afterDefense);
    const wantedCeDrain = Math.max(0, afterDefense - mitigatedDamage);
    absorbedByCe = Math.min(currentDefender.currentCe, wantedCeDrain);
    const unabsorbedCe = wantedCeDrain - absorbedByCe;

    currentDefender.currentCe = Math.max(0, currentDefender.currentCe - absorbedByCe);
    mitigatedDamage = Math.max(5, mitigatedDamage + unabsorbedCe);
  } else {
    const specialReduction = Math.min(0.65, Math.max(0, (currentDefender.specialDefense ?? 0) * 0.015));
    mitigatedDamage = Math.max(5, Math.round(afterDefense * (1 - specialReduction)));
  }

  if (isHeavenlyRestriction(currentDefender)) {
    mitigatedDamage = applyHeavenlyRestrictionMitigation(mitigatedDamage);
  }
  currentDefender.currentHp = Math.max(0, currentDefender.currentHp - mitigatedDamage);

  logs.push(
    currentDefender.usesCeMitigation
      ? `${currentAttacker.name} usou ${skill.name} em ${currentDefender.name}: -${mitigatedDamage} HP e -${absorbedByCe} EA (controle ${currentDefender.control ?? 0}).`
      : `${currentAttacker.name} usou ${skill.name} em ${currentDefender.name}: -${mitigatedDamage} HP (defesa especial ${currentDefender.specialDefense ?? 0}).`
  );

  if (currentDefender.currentHp === 0) {
    logs.push(`💀 ${currentDefender.name} sucumbiu e foi expurgado!`);
  }

  return {
    damageDealt: mitigatedDamage,
    ceMitigated: absorbedByCe,
    isKokusen,
    logMessages: logs,
    updatedAttacker: currentAttacker,
    updatedDefender: currentDefender,
  };
}

export function activateUtahimeRitual(
  utahime: CharacterCard,
  mode: BattleMode,
  team: CharacterCard[]
): { success: boolean; message: string; updatedUtahime: CharacterCard } {
  if (utahime.id !== 'utahime-iori') {
    return { success: false, message: 'Apenas Utahime Iori pode conduzir este ritual.', updatedUtahime: utahime };
  }

  if (mode !== '5v5') {
    return {
      success: false,
      message: 'Solo Proibido exige tabuleiro 5v5 para canalização de grupo!',
      updatedUtahime: utahime,
    };
  }

  const alliesAlive = team.filter((c) => c.id !== utahime.id && c.currentHp > 0);
  if (alliesAlive.length === 0) {
    return {
      success: false,
      message: 'Utahime precisa de ao menos 1 aliado vivo em campo para canalizar.',
      updatedUtahime: utahime,
    };
  }

  return {
    success: true,
    message: 'Utahime inicia a canalização de 5 turnos no tabuleiro 5v5 (1/5).',
    updatedUtahime: { ...utahime, isChantingUtahime: true, utahimeChantTurns: 1 },
  };
}

export function checkChosoGriefAscension(team: CharacterCard[]): { updatedTeam: CharacterCard[]; logs: string[] } {
  const logs: string[] = [];
  const choso = team.find((c) => c.id === 'choso' && c.currentHp > 0);
  if (!choso) return { updatedTeam: team.map((c) => ({ ...c })), logs };

  const fallenBrothers = team.filter((c) => (c.id === 'eso' || c.id === 'kechizu') && c.currentHp === 0);
  const targetBonus = fallenBrothers.length * 25;

  if (targetBonus > choso.chosoBloodRageBonus) {
    const diff = targetBonus - choso.chosoBloodRageBonus;
    logs.push(`🩸 LUTO FRATERNAL: Choso recebe +${diff} ATQ permanente.`);
    const updatedTeam = team.map((c) =>
      c.id === 'choso'
        ? { ...c, chosoBloodRageBonus: targetBonus, currentCe: Math.min(c.maxCe, c.currentCe + 30) }
        : { ...c }
    );
    return { updatedTeam, logs };
  }

  return { updatedTeam: team.map((c) => ({ ...c })), logs };
}

export function processTurnEnd(team: CharacterCard[]): { updatedTeam: CharacterCard[]; logs: string[] } {
  const logs: string[] = [];
  let restoreTeamCe = false;

  const stepped = team.map((card) => {
    const updated: CharacterCard = { ...card };

    if (updated.kokusenCooldownTurns > 0) {
      updated.kokusenCooldownTurns -= 1;
      if (updated.kokusenCooldownTurns === 0) {
        updated.inTheZone = false;
        logs.push(`Trava de Kokusen encerrada para ${updated.name}.`);
      }
    }

    if (updated.isChantingUtahime && updated.currentHp > 0) {
      updated.utahimeChantTurns += 1;
      logs.push(`Utahime canalizando (${updated.utahimeChantTurns}/5 turnos).`);
      if (updated.utahimeChantTurns >= 5) {
        updated.isChantingUtahime = false;
        updated.utahimeChantTurns = 0;
        restoreTeamCe = true;
        logs.push('🌟 RITUAL COMPLETO! EA do time restaurada ao máximo.');
      }
    }

    if (updated.currentHp > 0) {
      updated.currentCe = Math.min(updated.maxCe, updated.currentCe + 10);
    }

    return updated;
  });

  const updatedTeam = restoreTeamCe
    ? stepped.map((c) => (c.currentHp > 0 ? { ...c, currentCe: c.maxCe } : c))
    : stepped;

  return { updatedTeam, logs };
}




export function equipItemToCharacter(
  team: CharacterCard[],
  inventory: BoardItem[],
  characterId: string,
  itemId: string
): { updatedTeam: CharacterCard[]; updatedInventory: BoardItem[]; message: string } {
  const item = inventory.find((i) => i.id === itemId);
  if (!item) {
    return { updatedTeam: team, updatedInventory: inventory, message: 'Item não encontrado no inventário.' };
  }

  const target = team.find((c) => c.id === characterId && c.currentHp > 0);
  if (!target) {
    return { updatedTeam: team, updatedInventory: inventory, message: 'Selecione um personagem vivo para equipar.' };
  }

  const updatedTeam = team.map((c) => {
    if (c.id !== characterId) return c;
    const bonusControl = item.slotType === 'talisman' ? 2 : 0;
    const bonusCe = item.slotType === 'consumable' ? 25 : 0;
    const bonusDefense = item.slotType === 'relic' ? 4 : 0;
    return {
      ...c,
      control: (c.control ?? 0) + bonusControl,
      defense: c.defense + bonusDefense,
      currentCe: Math.min(c.maxCe, c.currentCe + bonusCe),
      equippedItems: [...(c.equippedItems ?? []), item],
    };
  });

  return {
    updatedTeam,
    updatedInventory: inventory.filter((i) => i.id !== itemId),
    message: `${target.name} equipou ${item.name} (${item.effectSummary}).`,
  };
}

export function pickAiAction(
  enemies: CharacterCard[],
  players: CharacterCard[],
  roll: number = Math.random()
): { actor: CharacterCard; skill: CharacterCard['skills'][number]; target: CharacterCard } | null {
  if (enemies.length === 0 || players.length === 0) return null;
  const actorIdx = Math.floor(roll * enemies.length) % enemies.length;
  const targetIdx = Math.floor(((roll * 7) % 1) * players.length) % players.length;
  const actor = enemies[actorIdx];
  const target = players[targetIdx];
  const skill = actor?.skills[0];
  if (!actor || !target || !skill) return null;
  return { actor, skill, target };
}


export interface MartialArtPreset {
  id: string;
  name: string;
  ceCost: number;
  damage: number;
  heal: number;
  isKokusenEligible: boolean;
  description: string;
}

export const UNIVERSAL_MARTIAL_ARTS_SKILLS: MartialArtPreset[] = [
  {
    id: 'base-strike-punch',
    name: 'Soco / Golpe Base',
    ceCost: 0,
    damage: 14,
    heal: 0,
    isKokusenEligible: true,
    description: 'Ataque corpo a corpo padr?o de qualquer lutador. Sem custo de EA.',
  },
  {
    id: 'martial-arts-rush',
    name: 'Artes Marciais: Sequ?ncia CQC',
    ceCost: 0,
    damage: 18,
    heal: 0,
    isKokusenEligible: true,
    description: 'Combina??o de golpes f?sicos, bloqueio e press?o em curta dist?ncia.',
  },
  {
    id: 'martial-arts-sweep',
    name: 'Artes Marciais: Chave e Queda',
    ceCost: 0,
    damage: 16,
    heal: 0,
    isKokusenEligible: false,
    description: 'Imobiliza??o e contra-ataque t?cnico para quebrar o ritmo do alvo.',
  },
];

export const MAKI_SOUL_SPLIT_KATANA = {
  id: 'split-soul-katana-tosama',
  name: 'Espada Alma Dividida (Tosama Grande)',
  slotType: 'relic' as const,
  effectSummary: 'Ferramenta amaldi?oada de Grau Especial: ignora parte da guarda f?sica e corta direto a alma.',
};

export function isMakiCharacter(card: Pick<CharacterCard, 'id' | 'name'>): boolean {
  const hay = `${card.id} ${card.name}`.toLowerCase();
  return hay.includes('maki');
}

export function ensureUniversalCombatLoadout(card: CharacterCard): CharacterCard {
  const isMaki = isMakiCharacter(card);
  const existingIds = new Set(card.skills.map((sk) => sk.id));

  const baseSkills = UNIVERSAL_MARTIAL_ARTS_SKILLS.map((preset) => {
    if (!isMaki) return { ...preset, imageUrl: card.imageUrl };
    const specialScale = preset.id === 'martial-arts-rush' ? 2.4 : 2.1;
    return {
      ...preset,
      id: `${preset.id}-special`,
      name: `${preset.name} (N?vel Especial)`,
      ceCost: 0,
      damage: Math.round(preset.damage * specialScale),
      description: `${preset.description} Restri??o Celestial: for?a de N?vel Especial sem EA.`,
      imageUrl: card.imageUrl,
    };
  });

  const mergedSkills = [
    ...baseSkills.filter((sk) => !existingIds.has(sk.id)),
    ...card.skills,
  ];

  const equippedItemsBase = card.equippedItems ?? [];
  const hasTosama = equippedItemsBase.some(
    (item) => item.id === MAKI_SOUL_SPLIT_KATANA.id || /tosama|alma dividida|split.?soul/i.test(item.name)
  );

  const equippedItems =
    isMaki && !hasTosama
      ? [MAKI_SOUL_SPLIT_KATANA, ...equippedItemsBase]
      : equippedItemsBase;

  return {
    ...card,
    currentCe: isMaki ? 0 : card.currentCe,
    maxCe: isMaki ? 0 : card.maxCe,
    attack: isMaki ? Math.max(card.attack, 38) : card.attack,
    skills: mergedSkills,
    equippedItems,
  };
}
