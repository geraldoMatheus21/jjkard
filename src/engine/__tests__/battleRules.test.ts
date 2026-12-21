import { INITIAL_ROSTER } from '../../data/roster';
import type { CharacterCard } from '../../types/jjk';
import {
  activateUtahimeRitual,
  checkChosoGriefAscension,
  executeAttack,
  processTurnEnd,
} from '../battleRules';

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

// 1. Kokusen: trava de turnos seguidos + entrada na Zona
{
  const yuji = cloneChar('itadori-yuji');
  const mahito = cloneChar('mahito');
  const kokusenSkill = yuji.skills[0];

  yuji.kokusenCooldownTurns = 2;
  yuji.inTheZone = true;

  const r1 = processTurnEnd([yuji]);
  assert(r1.updatedTeam[0].kokusenCooldownTurns === 1, 'cooldown deve ir para 1');
  assert(r1.updatedTeam[0].inTheZone === true, 'deve manter na Zona no turno 1');

  const r2 = processTurnEnd(r1.updatedTeam);
  assert(r2.updatedTeam[0].kokusenCooldownTurns === 0, 'cooldown deve zerar no turno 2');
  assert(r2.updatedTeam[0].inTheZone === false, 'Zona deve limpar ao zerar cooldown');

  const atk = executeAttack(r2.updatedTeam[0], mahito, kokusenSkill);
  assert(atk.updatedDefender.currentHp < mahito.currentHp, 'ataque deve causar dano');
}

// 2. Utahime: bloqueia fora de 2v2 e exige aliado vivo
{
  const utahime = cloneChar('utahime-iori');
  const yuji = cloneChar('itadori-yuji');

  const soloBlock = activateUtahimeRitual(utahime, '1v1', [utahime]);
  assert(soloBlock.success === false, 'ritual não pode rodar em 1v1');

  const deadAlly = { ...yuji, currentHp: 0 };
  const noAllyBlock = activateUtahimeRitual(utahime, '2v2', [utahime, deadAlly]);
  assert(noAllyBlock.success === false, 'ritual exige aliado vivo');

  const ok = activateUtahimeRitual(utahime, '2v2', [utahime, yuji]);
  assert(ok.success === true, 'ritual deve ativar em 2v2 com aliado vivo');
  assert(ok.updatedUtahime.isChantingUtahime === true, 'deve entrar em cântico');
}

// 3. Choso: ascensão cumulativa por queda de Eso e Kechizu
{
  const choso = cloneChar('choso');
  const esoDead = { ...cloneChar('eso'), currentHp: 0 };
  const kechizuDead = { ...cloneChar('kechizu'), currentHp: 0 };

  const afterOne = checkChosoGriefAscension([choso, esoDead, cloneChar('kechizu')]);
  assert(afterOne.updatedTeam[0].chosoBloodRageBonus === 25, '1 irmão caído = +25');

  const afterTwo = checkChosoGriefAscension([afterOne.updatedTeam[0], esoDead, kechizuDead]);
  assert(afterTwo.updatedTeam[0].chosoBloodRageBonus === 50, '2 irmãos caídos = +50');
}

console.log('battleRules.test.ts: OK');
