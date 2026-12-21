import React, { useEffect, useState } from 'react';
import type { CharacterCard, BattleMode, CardSkill } from '../types/jjk';
import { INITIAL_ROSTER } from '../data/roster';
import {
  canTargetDefender,
  executeAttack,
  activateUtahimeRitual,
  checkChosoGriefAscension,
  processTurnEnd,
} from '../engine/battleRules';
import './BattleArena.css';

interface BattleArenaProps {
  battleMode: BattleMode;
  playerInitialTeam: CharacterCard[];
  enemyInitialTeam: CharacterCard[];
  onBattleEnd: (winner: 'player' | 'enemy') => void;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  battleMode,
  playerInitialTeam,
  enemyInitialTeam,
  onBattleEnd,
}) => {
  const [playerTeam, setPlayerTeam] = useState<CharacterCard[]>(playerInitialTeam);
  const [enemyTeam, setEnemyTeam] = useState<CharacterCard[]>(enemyInitialTeam);
  const [selectedAttackerId, setSelectedAttackerId] = useState<string>(playerInitialTeam[0]?.id || '');
  const [selectedTargetId, setSelectedTargetId] = useState<string>(enemyInitialTeam[0]?.id || '');
  const [enemySlotOneId, setEnemySlotOneId] = useState<string>(enemyInitialTeam[0]?.id || 'mahito');
  const [enemySlotTwoId, setEnemySlotTwoId] = useState<string>(enemyInitialTeam[1]?.id || 'eso');
  const [turn, setTurn] = useState<number>(1);
  const [logs, setLogs] = useState<string[]>([
    `A Cortina foi baixada! Batalha ${battleMode} iniciada entre Feiticeiros e Maldições!`,
  ]);

  useEffect(() => {
    setPlayerTeam(playerInitialTeam);
    setEnemyTeam(enemyInitialTeam);
    setSelectedAttackerId(playerInitialTeam[0]?.id || '');
    setSelectedTargetId(enemyInitialTeam[0]?.id || '');
    setEnemySlotOneId(enemyInitialTeam[0]?.id || 'mahito');
    setEnemySlotTwoId(enemyInitialTeam[1]?.id || 'eso');
    setTurn(1);
  }, [battleMode, playerInitialTeam, enemyInitialTeam]);

  const appendLogs = (newMsgs: string[]) => {
    setLogs((prev) => [...newMsgs, ...prev]);
  };

  const applyEnemyLineup = () => {
    const ids = battleMode === '1v1' ? [enemySlotOneId] : [enemySlotOneId, enemySlotTwoId];
    const nextEnemies = ids.map((id) => {
      const found = INITIAL_ROSTER.find((c) => c.id === id) || INITIAL_ROSTER[0];
      return structuredClone(found);
    });
    setEnemyTeam(nextEnemies);
    setSelectedTargetId(nextEnemies[0]?.id || '');
    setTurn(1);
    appendLogs([`Oponentes atualizados para ${battleMode}: ${nextEnemies.map((e) => e.name).join(' & ')}.`]);
  };

  const handleUseSkill = (skill: CardSkill) => {
    const attacker = playerTeam.find((c) => c.id === selectedAttackerId);
    const target = enemyTeam.find((c) => c.id === selectedTargetId);

    if (!attacker || !target) {
      appendLogs(['Selecione o combatente ativo e o alvo antes de desferir a técnica.']);
      return;
    }
    if (attacker.currentHp <= 0) {
      appendLogs([`${attacker.name} está abatido e não pode agir.`]);
      return;
    }
    if (!canTargetDefender(target)) {
      appendLogs(['O alvo selecionado já sucumbiu. Escolha um oponente vivo.']);
      return;
    }

    if (skill.id === 'solo-forbidden') {
      const ritualRes = activateUtahimeRitual(attacker, battleMode, playerTeam);
      appendLogs([ritualRes.message]);
      if (ritualRes.success) {
        setPlayerTeam((prev) => prev.map((c) => (c.id === attacker.id ? ritualRes.updatedUtahime : c)));
      }
      return;
    }

    const outcome = executeAttack(attacker, target, skill);
    appendLogs(outcome.logMessages);

    setPlayerTeam((prev) => prev.map((c) => (c.id === outcome.updatedAttacker.id ? outcome.updatedAttacker : c)));
    let nextEnemyTeam = enemyTeam.map((c) => (c.id === outcome.updatedDefender.id ? outcome.updatedDefender : c));

    const chosoCheck = checkChosoGriefAscension(nextEnemyTeam);
    if (chosoCheck.logs.length > 0) {
      appendLogs(chosoCheck.logs);
      nextEnemyTeam = chosoCheck.updatedTeam;
    }
    setEnemyTeam(nextEnemyTeam);

    const nextAliveTarget = nextEnemyTeam.find((c) => c.currentHp > 0);
    if (nextAliveTarget && outcome.updatedDefender.currentHp <= 0) {
      setSelectedTargetId(nextAliveTarget.id);
    }

    if (nextEnemyTeam.every((c) => c.currentHp <= 0)) {
      appendLogs(['🏆 VITÓRIA! O campo foi expurgado com sucesso!']);
      onBattleEnd('player');
    }
  };

  const handlePassTurn = () => {
    const playerProcessed = processTurnEnd(playerTeam);
    const enemyProcessed = processTurnEnd(enemyTeam);

    appendLogs([
      `--- Rodada ${turn} concluída. Iniciativa alternada ---`,
      ...playerProcessed.logs,
      ...enemyProcessed.logs,
    ]);

    setPlayerTeam(playerProcessed.updatedTeam);
    setEnemyTeam(enemyProcessed.updatedTeam);

    const livingEnemies = enemyProcessed.updatedTeam.filter((e) => e.currentHp > 0);
    const livingPlayers = playerProcessed.updatedTeam.filter((p) => p.currentHp > 0);

    if (livingEnemies.length > 0 && livingPlayers.length > 0) {
      const aiAttacker = livingEnemies[0];
      const aiTarget = livingPlayers[Math.floor(Math.random() * livingPlayers.length)];
      const aiSkill = aiAttacker.skills[0];
      const aiOutcome = executeAttack(aiAttacker, aiTarget, aiSkill);

      appendLogs([`[Turno Inimigo] ${aiAttacker.name} ataca de volta!`, ...aiOutcome.logMessages]);

      setEnemyTeam((prev) => prev.map((c) => (c.id === aiOutcome.updatedAttacker.id ? aiOutcome.updatedAttacker : c)));
      let nextPlayerTeam = playerProcessed.updatedTeam.map((c) =>
        c.id === aiOutcome.updatedDefender.id ? aiOutcome.updatedDefender : c
      );

      const griefPlayer = checkChosoGriefAscension(nextPlayerTeam);
      if (griefPlayer.logs.length > 0) {
        appendLogs(griefPlayer.logs);
        nextPlayerTeam = griefPlayer.updatedTeam;
      }
      setPlayerTeam(nextPlayerTeam);

      if (nextPlayerTeam.every((c) => c.currentHp <= 0)) {
        appendLogs(['☠️ DERROTA! Seus feiticeiros caíram em combate...']);
        onBattleEnd('enemy');
      }
    }

    setTurn((prev) => prev + 1);
  };

  const activeAttacker = playerTeam.find((c) => c.id === selectedAttackerId);

  return (
    <div className="arena-container">
      <div className="arena-enemy-picker">
        <span className="arena-enemy-picker__label">Oponentes ({battleMode}):</span>
        <select
          className="arena-enemy-select"
          value={enemySlotOneId}
          onChange={(e) => setEnemySlotOneId(e.target.value)}
        >
          {INITIAL_ROSTER.map((char) => (
            <option key={char.id} value={char.id}>
              {char.name} ({char.grade})
            </option>
          ))}
        </select>

        {battleMode === '2v2' && (
          <select
            className="arena-enemy-select"
            value={enemySlotTwoId}
            onChange={(e) => setEnemySlotTwoId(e.target.value)}
          >
            {INITIAL_ROSTER.map((char) => (
              <option key={char.id} value={char.id}>
                {char.name} ({char.grade})
              </option>
            ))}
          </select>
        )}

        <button type="button" className="arena-enemy-apply-btn" onClick={applyEnemyLineup}>
          Reiniciar com Oponentes
        </button>
      </div>

      <div className="arena-battlefield-grid">
        <div className="arena-team-zone player-side">
          <h3 className="arena-zone-header">Seu Esquadrão (Aliados)</h3>
          <div className="arena-cards-row">
            {playerTeam.map((card) => {
              const isSelected = selectedAttackerId === card.id;
              const isFainted = card.currentHp <= 0;
              return (
                <div
                  key={card.id}
                  onClick={() => setSelectedAttackerId(card.id)}
                  className={`arena-character-card ${isSelected ? 'is-selected-attacker' : ''} ${isFainted ? 'is-fainted' : ''}`}
                >
                  <div className="arena-card-top-info">
                    <span className="arena-card-name">{card.name}</span>
                    <span className="arena-card-grade-tag">{card.grade}</span>
                  </div>
                  <div className="arena-card-stats">
                    HP: {card.currentHp}/{card.maxHp} | CE: {card.currentCe}/{card.maxCe}
                  </div>
                  {card.inTheZone && <span className="arena-tag-badge badge-zone">⚡ NA ZONA</span>}
                  {card.isChantingUtahime && (
                    <span className="arena-tag-badge badge-ritual">🎵 RITUAL ({card.utahimeChantTurns}/5)</span>
                  )}
                  {card.kokusenCooldownTurns > 0 && (
                    <span className="arena-tag-badge arena-tag-badge--cooldown">
                      Kokusen CD: {card.kokusenCooldownTurns}t
                    </span>
                  )}
                  {card.isChantingUtahime && (
                    <span className="arena-tag-badge arena-tag-badge--chant">
                      Ritual: {card.utahimeChantTurns}/5t
                    </span>
                  )}
                  {card.chosoBloodRageBonus > 0 && (
                    <span className="arena-tag-badge badge-grief">🩸 LUTO (+{card.chosoBloodRageBonus})</span>
                  )}
                </div>
              );
            })}
          </div>

          {activeAttacker && (
            <div className="arena-skills-section">
              <div className="arena-skills-heading">Habilidades de {activeAttacker.name}:</div>
              <div className="arena-skills-list">
                {activeAttacker.skills.map((skill) => (
                  <button
                    key={skill.id}
                    onClick={() => handleUseSkill(skill)}
                    className="arena-skill-btn"
                  >
                    <strong>{skill.name}</strong> ({skill.ceCost} CE)
                    <div className="arena-skill-meta">
                      Dano: {skill.damage} {skill.isKokusenEligible ? '• Pode Kokusen' : ''}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="arena-team-zone enemy-side">
          <h3 className="arena-zone-header">Oponentes Amaldiçoados (Alvo)</h3>
          <div className="arena-cards-row">
            {enemyTeam.map((card) => {
              const isSelected = selectedTargetId === card.id;
              const isFainted = card.currentHp <= 0;
              return (
                <div
                  key={card.id}
                  onClick={() => setSelectedTargetId(card.id)}
                  className={`arena-character-card ${isSelected ? 'is-selected-target' : ''} ${isFainted ? 'is-fainted' : ''}`}
                >
                  <div className="arena-card-top-info">
                    <span className="arena-card-name">{card.name}</span>
                    <span className="arena-card-grade-tag">{card.grade}</span>
                  </div>
                  <div className="arena-card-stats">
                    HP: {card.currentHp}/{card.maxHp} | CE: {card.currentCe}/{card.maxCe}
                  </div>
                  {card.kokusenCooldownTurns > 0 && (
                    <span className="arena-tag-badge arena-tag-badge--cooldown">
                      Kokusen CD: {card.kokusenCooldownTurns}t
                    </span>
                  )}
                  {card.isChantingUtahime && (
                    <span className="arena-tag-badge arena-tag-badge--chant">
                      Ritual: {card.utahimeChantTurns}/5t
                    </span>
                  )}
                  {card.chosoBloodRageBonus > 0 && (
                    <span className="arena-tag-badge badge-grief">🩸 LUTO (+{card.chosoBloodRageBonus} ATK)</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="arena-controls-panel">
        <button onClick={handlePassTurn} className="arena-pass-turn-btn">
          Passar Turno (Rodada {turn})
        </button>
      </div>

      <div className="arena-log-card">
        <div className="arena-log-title">Registro da Cortina de Combate:</div>
        {logs.map((log, idx) => (
          <div
            key={idx}
            className={`arena-log-entry ${log.includes('KOKUSEN') ? 'log-kokusen' : log.includes('LUTO') ? 'log-grief' : ''}`}
          >
            {log}
          </div>
        ))}
      </div>
    </div>
  );
};


