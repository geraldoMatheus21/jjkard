import React, { useMemo, useState } from 'react';
import type { BattleMode, BoardItem, BoardSlot, CharacterCard } from '../types/jjk';
import {
  activateUtahimeRitual,
  checkChosoGriefAscension,
  createEmptyBoardSlots,
  equipItemToCharacter,
  executeAttack,
  pickAiAction,
  grantAlternatingItem,
  modeSlotCap,
  processTurnEnd,
} from '../engine/battleRules';
import { createInitialDeckState, drawFromDeck, consumeCardFromHand } from '../engine/deckBuilder';
import type { DeckActionCard } from '../types/jjk';
import { JjkCard } from './JjkCard';
import './BattleArena.css';

interface BattleArenaProps {
  battleMode: BattleMode;
  playerInitialTeam: CharacterCard[];
  enemyInitialTeam: CharacterCard[];
  onBattleEnd: (winner: 'player' | 'enemy') => void;
}

function buildSlotsFromTeam(team: CharacterCard[]): BoardSlot[] {
  const slots = createEmptyBoardSlots();
  team.slice(0, 5).forEach((card, idx) => {
    slots[idx] = {
      index: idx as 0 | 1 | 2 | 3 | 4,
      occupant: structuredClone(card),
      deployedAtTurn: 1,
    };
  });
  return slots;
}

function extractLivingCards(slots: BoardSlot[]): CharacterCard[] {
  return slots
    .map((slot) => slot.occupant)
    .filter((card): card is CharacterCard => card !== null && card.currentHp > 0);
}

function syncTeamIntoSlots(slots: BoardSlot[], updatedTeam: CharacterCard[], turn: number): BoardSlot[] {
  const byId = new Map(updatedTeam.map((card) => [card.id, card]));
  return slots.map((slot) => {
    if (!slot.occupant) return slot;
    const replacement = byId.get(slot.occupant.id);
    if (!replacement) return slot;
    return {
      ...slot,
      occupant: replacement,
      deployedAtTurn: slot.deployedAtTurn ?? turn,
    };
  });
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  battleMode,
  playerInitialTeam,
  enemyInitialTeam,
  onBattleEnd,
}) => {
  const slotCap = modeSlotCap(battleMode);

  const [turn, setTurn] = useState(1);
  const [deckState, setDeckState] = useState(() => createInitialDeckState(playerInitialTeam, 4));
  const [playerSlots, setPlayerSlots] = useState<BoardSlot[]>(() => buildSlotsFromTeam(playerInitialTeam));
  const [enemySlots, setEnemySlots] = useState<BoardSlot[]>(() => buildSlotsFromTeam(enemyInitialTeam));
  const [benchQueue, setBenchQueue] = useState<CharacterCard[]>(() =>
    playerInitialTeam.slice(slotCap).map((c) => structuredClone(c))
  );
  const [inventory, setInventory] = useState<BoardItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [selectedEquipTargetId, setSelectedEquipTargetId] = useState<string>(
    () => playerInitialTeam[0]?.id ?? ''
  );

  const [selectedAttackerIndex, setSelectedAttackerIndex] = useState(0);
  const [selectedTargetIndex, setSelectedTargetIndex] = useState(0);
  const [battleOver, setBattleOver] = useState<'player' | 'enemy' | null>(null);
  const [logs, setLogs] = useState<string[]>([
    `Cortina erguida em modo ${battleMode} (teto de ${slotCap} espaços por lado). Itens concedidos a cada 5 turnos.`,
  ]);

  const playerTeam = useMemo(() => extractLivingCards(playerSlots), [playerSlots]);
  const enemyTeam = useMemo(() => extractLivingCards(enemySlots), [enemySlots]);

  const activeAttacker = playerTeam[selectedAttackerIndex] ?? playerTeam[0] ?? null;
  const activeTarget = enemyTeam[selectedTargetIndex] ?? enemyTeam[0] ?? null;

  const hasEmptyPlayerSlot = useMemo(
    () =>
      playerSlots
        .slice(0, slotCap)
        .some((slot) => slot.occupant === null),
    [playerSlots, slotCap]
  );

  const appendLogs = (entries: string[]) => {
    setLogs((prev) => [...entries, ...prev].slice(0, 80));
  };

  const evaluateOutcome = (nextPlayerSlots: BoardSlot[], nextEnemySlots: BoardSlot[]) => {
    const alivePlayers = extractLivingCards(nextPlayerSlots);
    const aliveEnemies = extractLivingCards(nextEnemySlots);
    const hasBenchDeploy = benchQueue.length > 0 && nextPlayerSlots.slice(0, slotCap).some((s) => s.occupant === null);

    if (aliveEnemies.length === 0) {
      setBattleOver('player');
      onBattleEnd('player');
      appendLogs(['🏆 Vitória! Todos os alvos inimigos foram expurgados.']);
      return true;
    }

    if (alivePlayers.length === 0 && !hasBenchDeploy) {
      setBattleOver('enemy');
      onBattleEnd('enemy');
      appendLogs(['💀 Derrota! Sua linha de frente caiu sem reservas disponíveis.']);
      return true;
    }

    return false;
  };

  const handleDeployBenchCharacter = (characterId: string, targetSlotIndex: number) => {
    if (battleOver) return;
    if (targetSlotIndex >= slotCap) {
      appendLogs([`Slot ${targetSlotIndex + 1} fora do limite do modo ${battleMode}.`]);
      return;
    }

    const slot = playerSlots[targetSlotIndex];
    if (!slot || slot.occupant !== null) {
      appendLogs(['Escolha um espaço vazio no tabuleiro para posicionar a carta.']);
      return;
    }

    const card = benchQueue.find((c) => c.id === characterId);
    if (!card) return;

    const nextSlots = playerSlots.map((s) =>
      s.index === targetSlotIndex
        ? { ...s, occupant: structuredClone(card), deployedAtTurn: turn }
        : s
    );

    setPlayerSlots(nextSlots);
    setBenchQueue((prev) => prev.filter((c) => c.id !== characterId));
    setSelectedEquipTargetId((prev) => prev || card.id);
    appendLogs([`📌 ${card.name} entrou em campo no espaço ${targetSlotIndex + 1} (turno ${turn}).`]);
  };

  const handleEquipSelectedItem = () => {
    if (battleOver || !selectedItemId || !selectedEquipTargetId) return;

    const result = equipItemToCharacter(playerTeam, inventory, selectedEquipTargetId, selectedItemId);
    const nextSlots = syncTeamIntoSlots(playerSlots, result.updatedTeam, turn);

    setPlayerSlots(nextSlots);
    setInventory(result.updatedInventory);
    setSelectedItemId(result.updatedInventory[0]?.id ?? '');
    appendLogs([result.message]);
  };

  const handleTriggerUtahimeRitual = () => {
    if (battleOver || !activeAttacker) return;
    const ritual = activateUtahimeRitual(activeAttacker, battleMode, playerTeam);
    if (!ritual.success) {
      appendLogs([ritual.message]);
      return;
    }

    const nextTeam = playerTeam.map((c) => (c.id === ritual.updatedUtahime.id ? ritual.updatedUtahime : c));
    const nextSlots = syncTeamIntoSlots(playerSlots, nextTeam, turn);
    setPlayerSlots(nextSlots);
    appendLogs([ritual.message]);
  };

  const handleUseSkill = (skillIndex: number) => {
    if (battleOver || !activeAttacker || !activeTarget) return;
    const skill = activeAttacker.skills[skillIndex];
    if (!skill) return;

    const roundLogs: string[] = [];

    const playerAttack = executeAttack(activeAttacker, activeTarget, skill);
    roundLogs.push(...playerAttack.logMessages);

    let nextPlayerTeam = playerTeam.map((c) =>
      c.id === playerAttack.updatedAttacker.id ? playerAttack.updatedAttacker : c
    );
    let nextEnemyTeam = enemyTeam.map((c) =>
      c.id === playerAttack.updatedDefender.id ? playerAttack.updatedDefender : c
    );

    const healAmount = skill.heal ?? 0;
    if (healAmount > 0) {
      nextPlayerTeam = nextPlayerTeam.map((c) =>
        c.id === playerAttack.updatedAttacker.id
          ? { ...c, currentHp: Math.min(c.maxHp, c.currentHp + healAmount) }
          : c
      );
      roundLogs.push(`${playerAttack.updatedAttacker.name} recuperou ${skill.heal} HP.`);
    }

    const enemyGrief = checkChosoGriefAscension(nextEnemyTeam);
    nextEnemyTeam = enemyGrief.updatedTeam;
    roundLogs.push(...enemyGrief.logs);

    let nextPlayerSlots = syncTeamIntoSlots(playerSlots, nextPlayerTeam, turn);
    let nextEnemySlots = syncTeamIntoSlots(enemySlots, nextEnemyTeam, turn);

    if (evaluateOutcome(nextPlayerSlots, nextEnemySlots)) {
      setPlayerSlots(nextPlayerSlots);
      setEnemySlots(nextEnemySlots);
      appendLogs(roundLogs);
      return;
    }

    const livingEnemies = extractLivingCards(nextEnemySlots);
    const livingPlayers = extractLivingCards(nextPlayerSlots);

    const aiAction = pickAiAction(livingEnemies, livingPlayers);
    if (aiAction) {
      const { actor: aiActor, skill: aiSkill, target: aiTarget } = aiAction;
      if (aiSkill && aiTarget) {
        const aiAttack = executeAttack(aiActor, aiTarget, aiSkill);
        roundLogs.push(...aiAttack.logMessages);

        nextEnemyTeam = livingEnemies.map((c) =>
          c.id === aiAttack.updatedAttacker.id ? aiAttack.updatedAttacker : c
        );
        nextPlayerTeam = livingPlayers.map((c) =>
          c.id === aiAttack.updatedDefender.id ? aiAttack.updatedDefender : c
        );

        const playerGrief = checkChosoGriefAscension(nextPlayerTeam);
        nextPlayerTeam = playerGrief.updatedTeam;
        roundLogs.push(...playerGrief.logs);

        nextPlayerSlots = syncTeamIntoSlots(nextPlayerSlots, nextPlayerTeam, turn);
        nextEnemySlots = syncTeamIntoSlots(nextEnemySlots, nextEnemyTeam, turn);
      }
    }

    const playerTurnEnd = processTurnEnd(extractLivingCards(nextPlayerSlots));
    const enemyTurnEnd = processTurnEnd(extractLivingCards(nextEnemySlots));
    roundLogs.push(...playerTurnEnd.logs, ...enemyTurnEnd.logs);

    nextPlayerSlots = syncTeamIntoSlots(nextPlayerSlots, playerTurnEnd.updatedTeam, turn);
    nextEnemySlots = syncTeamIntoSlots(nextEnemySlots, enemyTurnEnd.updatedTeam, turn);

    const nextTurn = turn + 1;
    const nextInventory = grantAlternatingItem(inventory, nextTurn);
    if (nextInventory.length > inventory.length) {
      const granted = nextInventory[nextInventory.length - 1];
      roundLogs.push(`🎒 Turno ${nextTurn}: novo item recebido no inventário -> ${granted.name}.`);
      if (!selectedItemId) {
        setSelectedItemId(granted.id);
      }
    }

    setPlayerSlots(nextPlayerSlots);
    setEnemySlots(nextEnemySlots);
    setInventory(nextInventory);
    setTurn(nextTurn);
    setSelectedTargetIndex(0);
    appendLogs(roundLogs);

    evaluateOutcome(nextPlayerSlots, nextEnemySlots);
  };

  const handleDiscardCard = (cardIndex: number) => {
    const targetCard = deckState.hand[cardIndex];
    if (!targetCard) return;
    const afterDiscard = consumeCardFromHand(deckState, String(cardIndex));
    const drawn = drawFromDeck(afterDiscard, 1);
    setDeckState(drawn.state);
    setLogs((prev) => [
      `Carta descartada: ${targetCard.name} (+1 carta comprada)${drawn.recycled ? ' [Baralho reciclado]' : ''}.`,
      ...prev,
    ]);
  };

  const handlePlayHandCard = (cardIndex: number, card: DeckActionCard) => {
    const owner = playerSlots
      .map((s) => s.occupant)
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .find((c) => c.id === card.ownerId && c.currentHp > 0);

    if (!owner) {
      setLogs((prev) => [`${card.ownerName} precisa estar ativo no tabuleiro para usar ${card.name}.`, ...prev]);
      return;
    }

    if (owner.currentCe < card.ceCost) {
      setLogs((prev) => [`EA insuficiente para ${card.name} (${owner.currentCe}/${card.ceCost}).`, ...prev]);
      return;
    }

    const afterConsume = consumeCardFromHand(deckState, String(cardIndex));
    const drawn = drawFromDeck(afterConsume, 1);
    setDeckState(drawn.state);
    if (typeof handleUseSkill === 'function') {
      const ownerSlotIdx = playerSlots.findIndex((slot) => slot.occupant?.id === owner.id);
      if (ownerSlotIdx !== -1) {
        setSelectedAttackerIndex(ownerSlotIdx);
      }
      const skillIdx = owner.skills.findIndex(
        (sk) => sk.id === card.id || card.id.endsWith(`__${sk.id}`) || sk.name === card.name
      );
      handleUseSkill(skillIdx >= 0 ? skillIdx : 0);
    }
  };

  return (
    <section className="arena-root">
      <header className="arena-topbar">
        <div>
          <h2>Tabuleiro Tático — {battleMode}</h2>
          <p className="arena-meta">
            Turno <strong>{turn}</strong> | Próximo item de turno: <strong>{5 - (turn % 5 || 5)}t</strong> | Espaços ativos: <strong>{playerTeam.length}/{slotCap}</strong>
          </p>
        </div>
        <div className="arena-controls">
          <label htmlFor="target-select">Alvo:</label>
          <select
            id="target-select"
            className="arena-enemy-select"
            value={selectedTargetIndex}
            onChange={(e) => setSelectedTargetIndex(Number(e.target.value))}
          >
            {enemyTeam.map((enemy, idx) => (
              <option key={enemy.id} value={idx}>
                {enemy.name} ({enemy.currentHp}/{enemy.maxHp} HP)
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="arena-board-grid">
        <div className="arena-side-panel">
          <h3>Seu Tabuleiro (5 espaços · limite {battleMode})</h3>
          <div className="arena-slots-grid">
            {playerSlots.map((slot) => {
              const card = slot.occupant;
              const isLockedByMode = slot.index >= slotCap;
              return (
                <div
                  key={slot.index}
                  className={`arena-slot-card ${isLockedByMode ? 'is-locked' : ''}`}
                >
                  <div className="arena-slot-header">
                    <span>Espaço {slot.index + 1}</span>
                    {isLockedByMode && <span className="arena-tag-badge">Bloqueado no {battleMode}</span>}
                  </div>
                  {card ? (
                    <>
                      <strong>{card.name}</strong>
                      <p className="arena-slot-stats">
                        HP {card.currentHp}/{card.maxHp} · EA {card.currentCe}/{card.maxCe}
                      </p>
                      <p className="arena-slot-stats">
                        {card.usesCeMitigation
                          ? `Mitigação EA (Controle ${card.control})`
                          : `Defesa Especial ${card.specialDefense}`}
                      </p>
                      <div className="arena-slot-badges">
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
                          <span className="arena-tag-badge">+{card.chosoBloodRageBonus} ATQ</span>
                        )}
                        {card.equippedItems.length > 0 && (
                          <span className="arena-tag-badge">Itens: {card.equippedItems.length}</span>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="arena-slot-empty">Vazio — pronto para posicionamento gradual.</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="arena-side-panel">
          <h3>Tabuleiro Rival</h3>
          <div className="arena-slots-grid">
            {enemySlots.map((slot) => {
              const card = slot.occupant;
              return (
                <div key={slot.index} className="arena-slot-card">
                  <div className="arena-slot-header">
                    <span>Espaço {slot.index + 1}</span>
                  </div>
                  {card ? (
                    <>
                      <strong>{card.name}</strong>
                      <p className="arena-slot-stats">
                        HP {card.currentHp}/{card.maxHp} · EA {card.currentCe}/{card.maxCe}
                      </p>
                      <div className="arena-slot-badges">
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
                      </div>
                    </>
                  ) : (
                    <p className="arena-slot-empty">Sem ocupante.</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {benchQueue.length > 0 && (
        <section className="arena-bench-panel">
          <h3>Reserva / Posicionamento Gradual</h3>
          <div className="arena-bench-list">
            {benchQueue.map((card) => {
              const firstOpenSlot = playerSlots.find((s) => s.index < slotCap && s.occupant === null);
              return (
                <div key={card.id} className="arena-bench-item">
                  <span>{card.name} (HP {card.maxHp})</span>
                  <button
                    type="button"
                    disabled={!hasEmptyPlayerSlot || !firstOpenSlot || Boolean(battleOver)}
                    onClick={() => firstOpenSlot && handleDeployBenchCharacter(card.id, firstOpenSlot.index)}
                  >
                    {firstOpenSlot ? `Entrar no Espaço ${firstOpenSlot.index + 1}` : 'Sem espaço'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="arena-inventory-panel">
        <h3>Inventário de Itens (A cada 5 turnos)</h3>
        {inventory.length === 0 ? (
          <p className="arena-slot-empty">Nenhum item acumulado ainda. Sobreviva até o turno 5 para receber o primeiro.</p>
        ) : (
          <div className="arena-inventory-controls">
            <select
              className="arena-enemy-select"
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
            >
              {inventory.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} — {item.effectSummary}
                </option>
              ))}
            </select>
            <select
              className="arena-enemy-select"
              value={selectedEquipTargetId}
              onChange={(e) => setSelectedEquipTargetId(e.target.value)}
            >
              {playerTeam.map((card) => (
                <option key={card.id} value={card.id}>
                  Equipar em: {card.name}
                </option>
              ))}
            </select>
            <button type="button" onClick={handleEquipSelectedItem} disabled={Boolean(battleOver)}>
              Equipar Carta
            </button>
          </div>
        )}
      </section>

      <section className="arena-actions-panel">
        <div className="arena-attacker-bar">
          <label htmlFor="attacker-select">Atuante:</label>
          <select
            id="attacker-select"
            className="arena-enemy-select"
            value={selectedAttackerIndex}
            onChange={(e) => setSelectedAttackerIndex(Number(e.target.value))}
          >
            {playerTeam.map((card, idx) => (
              <option key={card.id} value={idx}>
                {card.name} (EA {card.currentCe}/{card.maxCe})
              </option>
            ))}
          </select>

          {activeAttacker?.id === 'utahime-iori' && (
            <button type="button" onClick={handleTriggerUtahimeRitual} disabled={Boolean(battleOver)}>
              Iniciar Ritual 5v5
            </button>
          )}
        </div>

        
      <section className="arena-hand-panel">
        <div className="arena-hand-header">
          <h3>M?o de T?cnicas ({deckState.hand.length})</h3>
          <div className="arena-hand-stats">
            <span>Compra: {deckState.drawPile.length}</span>
            <span>Descarte: {deckState.discardPile.length}</span>
          </div>
        </div>
        <div className="arena-hand-grid">
          {deckState.hand.map((card, idx) => {
            const activeOwner = playerSlots
              .map((s) => s.occupant)
              .find((c) => c && c.id === card.ownerId && c.currentHp > 0);
            const canCast = Boolean(activeOwner && activeOwner.currentCe >= card.ceCost);

            return (
              <div key={`${card.id}-${idx}`} className="arena-hand-card-wrap">
                <JjkCard
                  title={card.name}
                  categoryLabel="T?CNICA"
                  mainBadgeValue={card.ceCost}
                  subBadgeTop={card.damage}
                  subBadgeBottom={card.heal ?? 0}
                  description={card.description}
                  footerCode={`${card.ownerName} ? ${activeOwner ? 'EM CAMPO' : 'FORA DE CAMPO'}`}
                  accentColor={card.accentColor}
                  imageUrl={card.imageUrl}
                  artInitials={card.name.slice(0, 2).toUpperCase()}
                  artSubtitle={card.ownerName}
                  disabled={!canCast}
                  onClick={() => handlePlayHandCard(idx, card)}
                />
                <div className="arena-hand-card-actions">
                  <button type="button" onClick={() => handleDiscardCard(idx)}>
                    Descartar (+1)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      </section>

      <section className="arena-log-panel">
        <h3>Registro de Combate</h3>
        <ul>
          {logs.map((entry, idx) => (
            <li key={`${idx}-${entry.slice(0, 12)}`}>{entry}</li>
          ))}
        </ul>
      </section>
    </section>
  );
};

export default BattleArena;


