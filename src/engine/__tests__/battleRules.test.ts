import { INITIAL_ROSTER } from '../../data/roster.ts';
import type { CharacterCard } from '../../types/jjk';
import {
  activateUtahimeRitual,
  canTargetDefender,
  checkChosoGriefAscension,
  executeAttack,
  processTurnEnd,
} from '../battleRules.ts';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function cloneChar(id: string): CharacterCard {
  const found = INITIAL_ROSTER.find((c) => c.id === id);
  if (!found) throw new Error(`Personagem não encontrado: ${id}`);
  return structuredClone(found);
}

// 1. Kokusen determinístico + trava consecutiva + limpeza no fim do turno
{
  const yuji = cloneChar('itadori-yuji');
  const mahito = cloneChar('mahito');
  const kokusenSkill = yuji.skills[0];

  const hit = executeAttack(yuji, mahito, kokusenSkill, () => 0.1);
  assert(hit.isKokusen === true, 'roll 0.1 deve disparar Kokusen');
  assert(hit.updatedAttacker.inTheZone === true, 'deve ativar Zona');
  assert(hit.updatedAttacker.kokusenCooldownTurns === 2, 'trava deve iniciar em 2');

  // Tentativa no turno seguinte não dispara Kokusen mesmo com roll baixo
  const second = executeAttack(hit.updatedAttacker, hit.updatedDefender, kokusenSkill, () => 0.01);
  assert(second.isKokusen === false, 'não pode disparar Kokusen em turnos seguidos');

  const r1 = processTurnEnd([hit.updatedAttacker]);
  assert(r1.updatedTeam[0].kokusenCooldownTurns === 1, 'cooldown vai para 1');
  const r2 = processTurnEnd(r1.updatedTeam);
  assert(r2.updatedTeam[0].kokusenCooldownTurns === 0, 'cooldown zera no 2º turno');
  assert(r2.updatedTeam[0].inTheZone === false, 'Zona limpa ao zerar cooldown');
}

// 2. Guarda de alvo abatido em 2v2
{
  const yuji = cloneChar('itadori-yuji');
  const fallen = { ...cloneChar('eso'), currentHp: 0 };
  assert(canTargetDefender(fallen) === false, 'alvo com 0 HP é inválido');

  const ceBefore = yuji.currentCe;
  const blocked = executeAttack(yuji, fallen, yuji.skills[0]);
  assert(blocked.damageDealt === 0, 'não causa dano em alvo abatido');
  assert(blocked.updatedAttacker.currentCe === ceBefore, 'não gasta CE em alvo abatido');
}

// 3. Utahime: bloqueia 1v1, exige aliado vivo e restaura CE do time no 5º turno
{
  const utahime = cloneChar('utahime-iori');
  const yuji = { ...cloneChar('itadori-yuji'), currentCe: 5 };

  assert(activateUtahimeRitual(utahime, '1v1', [utahime]).success === false, 'bloqueia 1v1');
  assert(
    activateUtahimeRitual(utahime, '2v2', [utahime, { ...yuji, currentHp: 0 }]).success === false,
    'bloqueia sem aliado vivo'
  );

  const started = activateUtahimeRitual(utahime, '2v2', [utahime, yuji]);
  assert(started.success === true, 'inicia em 2v2');

  let team = [started.updatedUtahime, yuji];
  for (let i = 0; i < 4; i++) {
    team = processTurnEnd(team).updatedTeam;
  }
  assert(team[0].isChantingUtahime === false, 'ritual encerra no 5º turno');
  assert(team[1].currentCe === team[1].maxCe, 'restaura CE máxima do aliado');
}

// 4. Choso: ascensão cumulativa por queda de Eso e Kechizu
{
  const choso = cloneChar('choso');
  const esoDead = { ...cloneChar('eso'), currentHp: 0 };
  const kechizuDead = { ...cloneChar('kechizu'), currentHp: 0 };

  const afterOne = checkChosoGriefAscension([choso, esoDead, cloneChar('kechizu')]);
  assert(afterOne.updatedTeam[0].chosoBloodRageBonus === 25, '1 irmão = +25');

  const afterTwo = checkChosoGriefAscension([afterOne.updatedTeam[0], esoDead, kechizuDead]);
  assert(afterTwo.updatedTeam[0].chosoBloodRageBonus === 50, '2 irmãos = +50');
}

console.log('battleRules.test.ts: OK');

