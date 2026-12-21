export type DieType = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20';

export interface DiceRollResult {
  die: DieType;
  rolls: number[];
  modifier: number;
  total: number;
  isNat20: boolean;
  isNat1: boolean;
  notation: string;
}

const DIE_SIDES: Record<DieType, number> = {
  d4: 4,
  d6: 6,
  d8: 8,
  d10: 10,
  d12: 12,
  d20: 20,
};

export function rollDice(
  count: number,
  die: DieType,
  modifier: number = 0,
  rng: () => number = Math.random
): DiceRollResult {
  const sides = DIE_SIDES[die];
  const rolls: number[] = [];

  for (let i = 0; i < Math.max(1, count); i += 1) {
    rolls.push(Math.floor(rng() * sides) + 1);
  }

  const sum = rolls.reduce((acc, n) => acc + n, 0);
  const total = sum + modifier;
  const isNat20 = die === 'd20' && count === 1 && rolls[0] === 20;
  const isNat1 = die === 'd20' && count === 1 && rolls[0] === 1;
  const modLabel = modifier === 0 ? '' : modifier > 0 ? `+${modifier}` : `${modifier}`;

  return {
    die,
    rolls,
    modifier,
    total,
    isNat20,
    isNat1,
    notation: `${count}${die}${modLabel} [${rolls.join(', ')}] = ${total}`,
  };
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
  rng: () => number = Math.random
): SpellAccuracyCheck {
  const roll = rollDice(1, 'd20', Math.floor(attackerControl / 2), rng);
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
