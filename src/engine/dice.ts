export type DieType = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20';

export interface DiceRollResult {
  id: string;
  die: DieType;
  count: number;
  rolls: number[];
  modifier: number;
  total: number;
  isNat20: boolean;
  isNat1: boolean;
  notation: string;
  rawNotation: string; // Ex.: "1d20" ou "2d6" para bibliotecas 3D (dice-box)
  reason?: string;
}

export type DiceRollListener = (event: DiceRollResult) => void;

const DIE_SIDES: Record<DieType, number> = {
  d4: 4,
  d6: 6,
  d8: 8,
  d10: 10,
  d12: 12,
  d20: 20,
};

const listeners = new Set<DiceRollListener>();
const rollHistory: DiceRollResult[] = [];
const MAX_ROLL_HISTORY = 40;

export function subscribeDiceRolls(listener: DiceRollListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDiceRollHistory(): readonly DiceRollResult[] {
  return rollHistory;
}

export function clearDiceRollHistory(): void {
  rollHistory.length = 0;
}

function emitRoll(result: DiceRollResult): void {
  rollHistory.unshift(result);
  if (rollHistory.length > MAX_ROLL_HISTORY) {
    rollHistory.length = MAX_ROLL_HISTORY;
  }
  for (const listener of listeners) {
    listener(result);
  }
}

export function rollDice(
  count: number,
  die: DieType,
  modifier: number = 0,
  options?: { reason?: string; rng?: () => number; silent?: boolean }
): DiceRollResult {
  const safeCount = Math.max(1, Math.floor(count));
  const sides = DIE_SIDES[die];
  const rng = options?.rng ?? Math.random;
  const rolls: number[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    rolls.push(Math.floor(rng() * sides) + 1);
  }

  const sum = rolls.reduce((acc, n) => acc + n, 0);
  const total = sum + modifier;
  const isNat20 = die === 'd20' && safeCount === 1 && rolls[0] === 20;
  const isNat1 = die === 'd20' && safeCount === 1 && rolls[0] === 1;
  const modLabel = modifier === 0 ? '' : modifier > 0 ? `+${modifier}` : `${modifier}`;
  const rawNotation = `${safeCount}${die}`;

  const result: DiceRollResult = {
    id: `roll-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    die,
    count: safeCount,
    rolls,
    modifier,
    total,
    isNat20,
    isNat1,
    rawNotation,
    notation: `${rawNotation}${modLabel} [${rolls.join(', ')}] = ${total}`,
    reason: options?.reason,
  };

  if (!options?.silent) {
    emitRoll(result);
  }

  return result;
}

export interface SpellAccuracyCheck {
  roll: DiceRollResult;
  targetDc: number;
  hit: boolean;
  criticalKokusen: boolean;
  fumble: boolean;
  summary: string;
}

export function rollSpellAccuracy(
  attackerControl: number,
  defenderDefense: number,
  kokusenEligible: boolean,
  options?: { spellName?: string; rng?: () => number }
): SpellAccuracyCheck {
  const modifier = Math.floor(attackerControl / 2);
  const roll = rollDice(1, 'd20', modifier, {
    reason: options?.spellName ? `Precisão: ${options.spellName}` : 'Precisão de Feitiço',
    rng: options?.rng,
  });
  const targetDc = 10 + Math.floor(defenderDefense / 2);

  if (roll.isNat1) {
    return {
      roll,
      targetDc,
      hit: false,
      criticalKokusen: false,
      fumble: true,
      summary: `Falha Crítica (1 natural no d20)! O feitiço errou o alvo (CD ${targetDc}).`,
    };
  }

  const criticalKokusen = kokusenEligible && (roll.isNat20 || roll.total >= targetDc + 8);
  const hit = roll.isNat20 || roll.total >= targetDc;

  return {
    roll,
    targetDc,
    hit,
    criticalKokusen,
    fumble: false,
    summary: hit
      ? `Precisão ${roll.notation} vs CD ${targetDc} → ${criticalKokusen ? 'ACERTO CRÍTICO (KOKUSEN)!' : 'Acertou!'}`
      : `Precisão ${roll.notation} vs CD ${targetDc} → Esquivou / Bloqueou!`,
  };
}

export function rollSpellDamageBonus(
  baseDamage: number,
  isKokusen: boolean,
  options?: { spellName?: string; rng?: () => number }
): { roll: DiceRollResult; finalDamage: number } {
  const die: DieType = baseDamage >= 35 ? 'd12' : baseDamage >= 20 ? 'd8' : 'd6';
  const count = isKokusen ? 2 : 1;
  const roll = rollDice(count, die, 0, {
    reason: options?.spellName ? `Dano: ${options.spellName}` : 'Rolagem de Dano',
    rng: options?.rng,
  });

  const multiplier = isKokusen ? 1.5 : 1;
  const finalDamage = Math.round((baseDamage + roll.total) * multiplier);
  return { roll, finalDamage };
}
