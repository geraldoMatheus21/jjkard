import type { CharacterCard, BattleMode, CardSkill } from '../types/jjk';

export interface ActionOutcome {
  damageDealt: number;
  isKokusen: boolean;
  logMessages: string[];
  updatedAttacker: CharacterCard;
  updatedDefender: CharacterCard;
}

export function canTargetDefender(defender: CharacterCard): boolean {
  return defender.currentHp > 0;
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
    return {
      damageDealt: 0,
      isKokusen: false,
      logMessages: logs,
      updatedAttacker: currentAttacker,
      updatedDefender: currentDefender,
    };
  }

  if (!canTargetDefender(currentDefender)) {
    logs.push(`${currentDefender.name} já foi expurgado e não pode ser alvo.`);
    return {
      damageDealt: 0,
      isKokusen: false,
      logMessages: logs,
      updatedAttacker: currentAttacker,
      updatedDefender: currentDefender,
    };
  }

  if (currentAttacker.currentCe < skill.ceCost) {
    logs.push(`${currentAttacker.name} tentou usar ${skill.name}, mas não possui Energia Amaldiçoada suficiente!`);
    return {
      damageDealt: 0,
      isKokusen: false,
      logMessages: logs,
      updatedAttacker: currentAttacker,
      updatedDefender: currentDefender,
    };
  }

  currentAttacker.currentCe = Math.max(0, currentAttacker.currentCe - skill.ceCost);
  let baseDamage = skill.damage + currentAttacker.attack + currentAttacker.chosoBloodRageBonus;

  if (currentAttacker.inTheZone) {
    baseDamage = Math.round(baseDamage * 1.5);
    logs.push(`⚡ ${currentAttacker.name} está na 'Zona' e amplia massivamente o impacto do golpe!`);
  }

  let isKokusen = false;
  if (skill.isKokusenEligible && currentAttacker.kokusenCooldownTurns === 0) {
    if (rng() <= 0.25) {
      isKokusen = true;
      baseDamage = Math.round(baseDamage * 2.5);
      currentAttacker.inTheZone = true;
      currentAttacker.kokusenCooldownTurns = 2;
      logs.push(`💥 KOKUSEN! O espaço distorce em negro avermelhado! ${currentAttacker.name} atinge um golpe perfeito com atraso de 0.000001s!`);
    }
  }

  const finalDamage = Math.max(5, baseDamage - Math.round(currentDefender.defense * 0.4));
  currentDefender.currentHp = Math.max(0, currentDefender.currentHp - finalDamage);
  logs.push(`${currentAttacker.name} desferiu ${skill.name} em ${currentDefender.name}, causando ${finalDamage} de dano.`);

  if (currentDefender.currentHp === 0) {
    logs.push(`💀 ${currentDefender.name} sucumbiu e foi expurgado!`);
  }

  return {
    damageDealt: finalDamage,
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

  if (mode !== '2v2') {
    return {
      success: false,
      message: 'Regra Quebrada: O Ritual de Utahime exige batalha em grupo (2v2) para canalização segura!',
      updatedUtahime: utahime,
    };
  }

  const alliesAlive = team.filter((c) => c.id !== utahime.id && c.currentHp > 0);
  if (alliesAlive.length === 0) {
    return {
      success: false,
      message: 'Utahime não pode realizar seu ritual solo sem a proteção de um aliado vivo!',
      updatedUtahime: utahime,
    };
  }

  const updatedUtahime: CharacterCard = {
    ...utahime,
    isChantingUtahime: true,
    utahimeChantTurns: 1,
  };

  return {
    success: true,
    message: 'Utahime começa o canto e dança ritualística para amplificar a CE da equipe (1/5 turnos)!',
    updatedUtahime,
  };
}

export function checkChosoGriefAscension(team: CharacterCard[]): { updatedTeam: CharacterCard[]; logs: string[] } {
  const logs: string[] = [];
  const choso = team.find((c) => c.id === 'choso' && c.currentHp > 0);

  if (!choso) {
    return { updatedTeam: team.map((c) => ({ ...c })), logs };
  }

  const fallenBrothers = team.filter(
    (c) => (c.id === 'eso' || c.id === 'kechizu') && c.currentHp === 0
  );

  const targetBonus = fallenBrothers.length * 25;
  if (targetBonus > choso.chosoBloodRageBonus) {
    const diff = targetBonus - choso.chosoBloodRageBonus;
    logs.push(`🩸 LUTO FRATERNAL: Sentindo a morte de seus irmãos, o sangue de Choso ferve! +${diff} de ATQ permanente!`);

    const updatedTeam = team.map((c) => {
      if (c.id === 'choso') {
        return {
          ...c,
          chosoBloodRageBonus: targetBonus,
          currentCe: Math.min(c.maxCe, c.currentCe + 30),
        };
      }
      return { ...c };
    });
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
        logs.push(`O transe da 'Zona' se dissipou para ${updated.name}. A trava de Kokusen expirou.`);
      }
    }

    if (updated.isChantingUtahime && updated.currentHp > 0) {
      updated.utahimeChantTurns += 1;
      logs.push(`Utahime mantém o cântico e a dança ritualística (${updated.utahimeChantTurns}/5 turnos).`);

      if (updated.utahimeChantTurns >= 5) {
        updated.isChantingUtahime = false;
        updated.utahimeChantTurns = 0;
        restoreTeamCe = true;
        logs.push(`🌟 RITUAL COMPLETO! Solo Proibido atinge 120% do potencial! A Energia Amaldiçoada do time é restaurada ao máximo!`);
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
