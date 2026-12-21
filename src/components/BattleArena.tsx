import React, { useMemo, useState } from 'react';
import type { BattleMode, BoardItem, BoardSlot, CharacterCard, DeckActionCard } from '../types/jjk';
import type { PvpBroadcastEvent } from '../engine/roomRealtime';
import {
  activateUtahimeRitual,
  checkChosoGriefAscension,
  equipItemToCharacter,
  executeAttack,
  pickAiAction,
  grantAlternatingItem,
  modeSlotCap,
  ensureUniversalCombatLoadout,
  processTurnEnd,
} from '../engine/battleRules';
import { createInitialDeckState, drawFromDeck, consumeCardFromHand } from '../engine/deckBuilder';
import {
  buildCharacterDeckSheet,
  setCardCooldown,
  tickCooldowns,
  type CooldownMap,
} from '../engine/deckCooldown';
import { JjkCard } from './JjkCard';
import './BattleArena.css';

interface BattleArenaProps {
  battleMode: BattleMode;
  playerInitialTeam: CharacterCard[];
  enemyInitialTeam: CharacterCard[];
  onBattleEnd: (winner: 'player' | 'enemy') => void;
  onExitArena: () => void;
  roomId?: string;
  currentUsername?: string;
  isHost?: boolean;
  onSendPvpEvent?: (event: Record<string, unknown> & { type: PvpBroadcastEvent['type']; sender: string }) => Promise<void> | void;
  pvpEvents?: PvpBroadcastEvent[];
}

function buildSlotsFromTeam(team: CharacterCard[], cap: number): BoardSlot[] {
  const count = Math.max(1, Math.min(5, cap));
  return Array.from({ length: count }, (_, idx) => {
    const card = team[idx];
    return {
      index: idx as 0 | 1 | 2 | 3 | 4,
      occupant: card && card.currentHp > 0 ? structuredClone(card) : null,
      deployedAtTurn: 1,
    };
  });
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
    if (replacement.currentHp <= 0) {
      return { ...slot, occupant: null };
    }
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
  onExitArena,
  roomId,
  currentUsername,
  isHost,
  onSendPvpEvent,
  pvpEvents = [],
}) => {
  const slotCap = modeSlotCap(battleMode);
  const normalizedPlayerTeam = useMemo(
    () => playerInitialTeam.map((card) => ensureUniversalCombatLoadout(card)),
    [playerInitialTeam]
  );
  const normalizedEnemyTeam = useMemo(
    () => enemyInitialTeam.map((card) => ensureUniversalCombatLoadout(card)),
    [enemyInitialTeam]
  );

  const [turn, setTurn] = useState(1);
  const [deckState, setDeckState] = useState(() => createInitialDeckState(normalizedPlayerTeam, 4));
  const [playerSlots, setPlayerSlots] = useState<BoardSlot[]>(() => buildSlotsFromTeam(normalizedPlayerTeam, slotCap));
  const [enemySlots, setEnemySlots] = useState<BoardSlot[]>(() => buildSlotsFromTeam(normalizedEnemyTeam, slotCap));
  const [defeatedIds, setDefeatedIds] = useState<string[]>(() =>
    [...playerInitialTeam, ...enemyInitialTeam]
      .filter((c) => c.currentHp <= 0)
      .map((c) => c.id)
  );
  const [cooldowns, setCooldowns] = useState<CooldownMap>({});
  const [expandedDeck, setExpandedDeck] = useState<{ team: 'player' | 'enemy'; card: CharacterCard } | null>(
    null
  );

  const [benchQueue, setBenchQueue] = useState<CharacterCard[]>(() =>
    battleMode === '1v1'
      ? []
      : playerInitialTeam
          .slice(slotCap)
          .filter((c) => c.currentHp > 0)
          .map((c) => structuredClone(c))
  );
  const [inventory, setInventory] = useState<BoardItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [selectedEquipTargetId, setSelectedEquipTargetId] = useState<string>(
    () => playerInitialTeam.find((c) => c.currentHp > 0)?.id ?? ''
  );

  const [selectedAttackerIndex, setSelectedAttackerIndex] = useState(0);
  const [selectedTargetIndex, setSelectedTargetIndex] = useState(0);
  const [battleOver, setBattleOver] = useState<'player' | 'enemy' | null>(null);
  const [logs, setLogs] = useState<string[]>([
    `Cortina erguida em modo ${battleMode} (teto de ${slotCap} espaços por lado). Azul = Aliado · Vermelho = Rival.`,
  ]);

  const playerTeam = useMemo(() => extractLivingCards(playerSlots), [playerSlots]);
  const enemyTeam = useMemo(() => extractLivingCards(enemySlots), [enemySlots]);

  const focusedPlayerCard =
    expandedDeck?.team === 'player'
      ? playerTeam.find((c) => c.id === expandedDeck.card.id) ?? null
      : null;
  const activeAttacker = focusedPlayerCard ?? playerTeam[selectedAttackerIndex] ?? playerTeam[0] ?? null;
  const activeTarget = enemyTeam[selectedTargetIndex] ?? enemyTeam[0] ?? null;

  const hasEmptyPlayerSlot = useMemo(
    () => playerSlots.slice(0, slotCap).some((slot) => slot.occupant === null),
    [playerSlots, slotCap]
  );

  const expandedSheet = useMemo(() => {
    if (!expandedDeck) return null;
    const isDefeated = expandedDeck.card.currentHp <= 0 || defeatedIds.includes(expandedDeck.card.id);
    return buildCharacterDeckSheet(
      { ...expandedDeck.card, currentHp: isDefeated ? 0 : expandedDeck.card.currentHp },
      expandedDeck.team,
      cooldowns
    );
  }, [expandedDeck, cooldowns, defeatedIds]);



  const displayLogs = useMemo(() => {
    const remoteEntries = pvpEvents
      .filter((ev): ev is Extract<PvpBroadcastEvent, { type: 'turn_action' }> => ev.type === 'turn_action')
      .filter((ev) => !currentUsername || ev.sender !== currentUsername)
      .map((ev) => {
        const actionLabel =
          typeof ev.action?.summary === 'string' ? ev.action.summary : 'A??o recebida do oponente.';
        return `?? PvP (${ev.sender} ? T${ev.turn}): ${actionLabel}`;
      });
    return [...remoteEntries, ...logs].slice(0, 80);
  }, [pvpEvents, currentUsername, logs]);

  const appendLogs = (entries: string[]) => {
    setLogs((prev) => [...entries, ...prev].slice(0, 80));
  };

  const registerDefeatedFromSlots = (pSlots: BoardSlot[], eSlots: BoardSlot[]) => {
    const newlyDead = [...pSlots, ...eSlots]
      .map((s) => s.occupant)
      .filter((c): c is CharacterCard => Boolean(c && c.currentHp <= 0))
      .map((c) => c.id);
    if (newlyDead.length === 0) return;
    setDefeatedIds((prev) => Array.from(new Set([...prev, ...newlyDead])));
    setBenchQueue((prev) => prev.filter((c) => !newlyDead.includes(c.id)));
  };

  const evaluateOutcome = (nextPlayerSlots: BoardSlot[], nextEnemySlots: BoardSlot[]) => {
    const alivePlayers = extractLivingCards(nextPlayerSlots);
    const aliveEnemies = extractLivingCards(nextEnemySlots);
    const hasBenchDeploy =
      benchQueue.some((c) => c.currentHp > 0 && !defeatedIds.includes(c.id)) &&
      nextPlayerSlots.slice(0, slotCap).some((s) => s.occupant === null);

    if (aliveEnemies.length === 0) {
      setBattleOver('player');
      onBattleEnd('player');
      window.dispatchEvent(
        new CustomEvent('jjk:battle-ended', {
          detail: {
            winner: 'player',
            teamName: 'Time Azul',
            members: playerInitialTeam.map((card) => card.name),
          },
        })
      );
      appendLogs(['🏆 Vitória! Todos os alvos inimigos foram expurgados.']);
      return true;
    }

    if (alivePlayers.length === 0 && !hasBenchDeploy) {
      setBattleOver('enemy');
      onBattleEnd('enemy');
      window.dispatchEvent(
        new CustomEvent('jjk:battle-ended', {
          detail: {
            winner: 'enemy',
            teamName: 'Time Vermelho',
            members: enemyInitialTeam.map((card) => card.name),
          },
        })
      );
      appendLogs(['💀 Derrota! Sua linha de frente caiu sem reservas disponíveis.']);
      return true;
    }

    return false;
  };

  const handleDeployBenchCharacter = (characterId: string, targetSlotIndex: number) => {
    if (battleOver) return;
    if (defeatedIds.includes(characterId)) {
      appendLogs(['🚫 Carta com HP zerado está bloqueada e não pode entrar em campo.']);
      return;
    }
    if (targetSlotIndex >= slotCap) {
      appendLogs([`Slot ${targetSlotIndex + 1} fora do limite do modo ${battleMode}.`]);
      return;
    }

    const slot = playerSlots[targetSlotIndex];
    if (!slot || slot.occupant !== null) {
      appendLogs(['Escolha um espaço vazio no tabuleiro para posicionar a carta.']);
      return;
    }

    const card = benchQueue.find((c) => c.id === characterId && c.currentHp > 0);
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
    if (defeatedIds.includes(selectedEquipTargetId)) {
      appendLogs(['🚫 Não é possível equipar item em carta derrotada.']);
      return;
    }

    const result = equipItemToCharacter(playerTeam, inventory, selectedEquipTargetId, selectedItemId);
    const nextSlots = syncTeamIntoSlots(playerSlots, result.updatedTeam, turn);

    setPlayerSlots(nextSlots);
    setInventory(result.updatedInventory);
    setSelectedItemId(result.updatedInventory[0]?.id ?? '');
    appendLogs([result.message]);
  };

  const handleTriggerUtahimeRitual = () => {
    if (battleOver || !activeAttacker || activeAttacker.currentHp <= 0) return;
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


  const handleUseEquippedItem = (item: BoardItem) => {
    if (battleOver || !activeAttacker || activeAttacker.currentHp <= 0) return;
    const itemCdKey = `item__${item.id}`;
    const currentCd = cooldowns[activeAttacker.id]?.[itemCdKey] ?? 0;
    if (currentCd > 0) {
      appendLogs([`? ${item.name} est? em recarga (${currentCd} turno(s) restante(s)).`]);
      return;
    }

    const roundLogs: string[] = [];
    const nextPlayerTeam = playerTeam.map((c) => {
      if (c.id !== activeAttacker.id) return c;
      if (item.slotType === 'consumable') {
        return { ...c, currentCe: Math.min(c.maxCe, c.currentCe + 25) };
      }
      if (item.slotType === 'talisman') {
        return { ...c, control: c.control + 1 };
      }
      return { ...c, defense: c.defense + 2, currentHp: Math.min(c.maxHp, c.currentHp + 15) };
    });

    roundLogs.push(`?? ${activeAttacker.name} ativou o item ${item.name}: ${item.effectSummary}`);

    let nextCooldowns = setCardCooldown(cooldowns, activeAttacker.id, itemCdKey, 1);
    let nextPlayerSlots = syncTeamIntoSlots(playerSlots, nextPlayerTeam, turn);
    let nextEnemySlots = enemySlots;

    const livingEnemies = extractLivingCards(nextEnemySlots);
    const livingPlayers = extractLivingCards(nextPlayerSlots);
    const aiAction = pickAiAction(livingEnemies, livingPlayers);
    if (aiAction && aiAction.skill && aiAction.target && aiAction.actor.currentHp > 0) {
      const aiAttack = executeAttack(aiAction.actor, aiAction.target, aiAction.skill);
      roundLogs.push(...aiAttack.logMessages);
      const updatedEnemies = livingEnemies.map((c) =>
        c.id === aiAttack.updatedAttacker.id ? aiAttack.updatedAttacker : c
      );
      const updatedPlayers = livingPlayers.map((c) =>
        c.id === aiAttack.updatedDefender.id ? aiAttack.updatedDefender : c
      );
      nextPlayerSlots = syncTeamIntoSlots(nextPlayerSlots, updatedPlayers, turn);
      nextEnemySlots = syncTeamIntoSlots(nextEnemySlots, updatedEnemies, turn);
      registerDefeatedFromSlots(nextPlayerSlots, nextEnemySlots);
    }

    const playerTurnEnd = processTurnEnd(extractLivingCards(nextPlayerSlots));
    const enemyTurnEnd = processTurnEnd(extractLivingCards(nextEnemySlots));
    roundLogs.push(...playerTurnEnd.logs, ...enemyTurnEnd.logs);

    nextPlayerSlots = syncTeamIntoSlots(nextPlayerSlots, playerTurnEnd.updatedTeam, turn);
    nextEnemySlots = syncTeamIntoSlots(nextEnemySlots, enemyTurnEnd.updatedTeam, turn);
    nextCooldowns = tickCooldowns(nextCooldowns);

    const nextTurn = turn + 1;
    const nextInventory = grantAlternatingItem(inventory, nextTurn);
    if (nextInventory.length > inventory.length) {
      const granted = nextInventory[nextInventory.length - 1];
      roundLogs.push(`?? Turno ${nextTurn}: novo item recebido no invent?rio -> ${granted.name}.`);
      if (!selectedItemId) setSelectedItemId(granted.id);
    }

    setCooldowns(nextCooldowns);
    setPlayerSlots(nextPlayerSlots);
    setEnemySlots(nextEnemySlots);
    setInventory(nextInventory);
    setTurn(nextTurn);
    appendLogs(roundLogs);
    evaluateOutcome(nextPlayerSlots, nextEnemySlots);
  };

  const handleUseSkill = (skillIndex: number, sourceCardId?: string) => {
    if (battleOver || !activeAttacker || !activeTarget) return;
    if (activeAttacker.currentHp <= 0 || defeatedIds.includes(activeAttacker.id)) {
      appendLogs([`🚫 ${activeAttacker.name} está com HP zerado e não pode agir.`]);
      return;
    }

    const skill = activeAttacker.skills[skillIndex];
    if (!skill) return;

    const cardKey = sourceCardId ?? skill.id;
    const currentCd = Math.max(cooldowns[activeAttacker.id]?.[cardKey] ?? 0, cooldowns[activeAttacker.id]?.[skill.id] ?? 0);
    if (currentCd > 0) {
      appendLogs([`⏳ ${skill.name} está em recarga (${currentCd} turno(s) restante(s)).`]);
      return;
    }

    const roundLogs: string[] = [];

    const playerAttack = executeAttack(activeAttacker, activeTarget, skill);
    if (onSendPvpEvent && currentUsername) {
      void onSendPvpEvent({
        type: 'turn_action',
        sender: currentUsername,
        turn,
        action: {
          attackerId: activeAttacker.id,
          targetId: activeTarget.id,
          skillId: skill.id,
          summary: playerAttack.logMessages[0] ?? `${activeAttacker.name} usou ${skill.name}`,
        },
      });
    }
    roundLogs.push(...playerAttack.logMessages);

    const baseCd = skill.isKokusenEligible ? 3 : skill.damage >= 35 ? 3 : skill.ceCost >= 25 ? 2 : 1;
    let nextCooldowns = setCardCooldown(cooldowns, activeAttacker.id, cardKey, baseCd);

    let nextPlayerTeam = playerTeam.map((c) =>
      c.id === playerAttack.updatedAttacker.id ? playerAttack.updatedAttacker : c
    );
    let nextEnemyTeam = enemyTeam.map((c) =>
      c.id === playerAttack.updatedDefender.id ? playerAttack.updatedDefender : c
    );

    const healAmount = skill.heal ?? 0;
    if (healAmount > 0 && playerAttack.updatedAttacker.currentHp > 0) {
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
    registerDefeatedFromSlots(nextPlayerSlots, nextEnemySlots);

    if (evaluateOutcome(nextPlayerSlots, nextEnemySlots)) {
      setCooldowns(nextCooldowns);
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
      if (aiSkill && aiTarget && aiActor.currentHp > 0) {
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
        registerDefeatedFromSlots(nextPlayerSlots, nextEnemySlots);
      }
    }

    const playerTurnEnd = processTurnEnd(extractLivingCards(nextPlayerSlots));
    const enemyTurnEnd = processTurnEnd(extractLivingCards(nextEnemySlots));
    roundLogs.push(...playerTurnEnd.logs, ...enemyTurnEnd.logs);

    nextPlayerSlots = syncTeamIntoSlots(nextPlayerSlots, playerTurnEnd.updatedTeam, turn);
    nextEnemySlots = syncTeamIntoSlots(nextEnemySlots, enemyTurnEnd.updatedTeam, turn);
    nextCooldowns = tickCooldowns(nextCooldowns);

    const nextTurn = turn + 1;
    const nextInventory = grantAlternatingItem(inventory, nextTurn);
    if (nextInventory.length > inventory.length) {
      const granted = nextInventory[nextInventory.length - 1];
      roundLogs.push(`🎒 Turno ${nextTurn}: novo item recebido no inventário -> ${granted.name}.`);
      if (!selectedItemId) {
        setSelectedItemId(granted.id);
      }
    }

    setCooldowns(nextCooldowns);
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
    if (defeatedIds.includes(card.ownerId)) {
      setLogs((prev) => [`🚫 ${card.ownerName} está derrotado (HP 0) e bloqueado.`, ...prev]);
      return;
    }

    const owner = playerSlots
      .map((s) => s.occupant)
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .find((c) => c.id === card.ownerId && c.currentHp > 0);

    if (!owner) {
      setLogs((prev) => [`${card.ownerName} precisa estar ativo no tabuleiro para usar ${card.name}.`, ...prev]);
      return;
    }

    const remainingCd = cooldowns[owner.id]?.[card.id] ?? 0;
    if (remainingCd > 0) {
      setLogs((prev) => [`⏳ ${card.name} em recarga (${remainingCd}t).`, ...prev]);
      return;
    }

    if (owner.currentCe < card.ceCost) {
      setLogs((prev) => [`EA insuficiente para ${card.name} (${owner.currentCe}/${card.ceCost}).`, ...prev]);
      return;
    }

    const afterConsume = consumeCardFromHand(deckState, String(cardIndex));
    const drawn = drawFromDeck(afterConsume, 1);
    setDeckState(drawn.state);

    const ownerSlotIdx = playerSlots.findIndex((slot) => slot.occupant?.id === owner.id);
    if (ownerSlotIdx !== -1) {
      setSelectedAttackerIndex(ownerSlotIdx);
    }
    const skillIdx = owner.skills.findIndex(
      (sk) => sk.id === card.id || card.id.endsWith(`__${sk.id}`) || sk.name === card.name
    );
    handleUseSkill(skillIdx >= 0 ? skillIdx : 0, card.id);
  };

  return (
    <section className="arena-root">
      <header className="arena-topbar">
        <div>
          <h2>Tabuleiro T?tico ? {battleMode}{roomId ? ` ? Sala ${roomId.slice(-4)} (${isHost ? "Host" : "Convidado"})` : ""}</h2>
          <p className="arena-meta">
            Turno <strong>{turn}</strong> | Próximo item de turno: <strong>{5 - (turn % 5 || 5)}t</strong> | Espaços ativos: <strong>{playerTeam.length}/{slotCap}</strong>
          </p>
        </div>
        <div className="arena-controls">
          <label htmlFor="target-select">Alvo (Vermelho):</label>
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
          <button type="button" className="portal-btn arena-exit-btn" onClick={onExitArena}>
            Sair da arena
          </button>
        </div>
      </header>

      {battleOver && (
        <section
          className={`arena-battle-result ${battleOver === 'player' ? 'is-player-winner' : 'is-enemy-winner'}`}
          role="status"
          aria-live="assertive"
        >
          <span className="arena-battle-result-eyebrow">Batalha encerrada</span>
          <h2>
            Equipe campeã: {battleOver === 'player' ? 'Time Azul' : 'Time Vermelho'}
          </h2>
          <p>
            {(battleOver === 'player' ? playerInitialTeam : enemyInitialTeam)
              .map((card) => card.name)
              .join(' · ')}
          </p>
          <button type="button" className="portal-btn portal-btn--primary" onClick={onExitArena}>
            Sair da arena
          </button>
        </section>
      )}

      <div className="arena-board-grid">
        <div className="arena-side-panel" style={{ borderColor: '#3b82f6' }}>
          <h3 style={{ color: '#60a5fa' }}>Time Azul (Aliado · {battleMode})</h3>
          <div className="arena-slots-grid">
            {playerSlots.map((slot) => {
              const card = slot.occupant;
              const isLockedByMode = false;
              return (
                <div
                  key={slot.index}
                  className={`arena-slot-card ${isLockedByMode ? 'is-locked' : ''}`}
                  style={{
                    borderColor: '#3b82f6',
                    cursor: card ? 'pointer' : 'default',
                  }}
                  onClick={() => {
                    if (!card) return;
                    const idx = playerTeam.findIndex((c) => c.id === card.id);
                    if (idx !== -1) setSelectedAttackerIndex(idx);
                    setExpandedDeck((prev) =>
                      prev?.team === 'player' && prev.card.id === card.id
                        ? null
                        : { team: 'player', card }
                    );
                  }}
                >
                  <div className="arena-slot-header">
                    <span>Espaço {slot.index + 1}</span>
                    {isLockedByMode && <span className="arena-tag-badge">Bloqueado no {battleMode}</span>}
                  </div>
                  {card ? (
                    <>
                      <strong style={{ color: '#93c5fd' }}>{card.name}</strong>
                      <p className="arena-slot-stats">
                        HP {card.currentHp}/{card.maxHp} · EA {card.currentCe}/{card.maxCe}
                      </p>
                      <p className="arena-slot-stats">Clique para expandir deck ({card.skills.length} técnicas)</p>
                      <div className="arena-slot-badges">
                        {card.kokusenCooldownTurns > 0 && (
                          <span className="arena-tag-badge arena-tag-badge--cooldown">
                            Kokusen CD: {card.kokusenCooldownTurns}t
                          </span>
                        )}
                        {card.equippedItems.length > 0 && (
                          <span className="arena-tag-badge">Itens: {card.equippedItems.length}</span>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="arena-slot-empty">Vazio ou derrotado (HP 0 bloqueado).</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="arena-side-panel" style={{ borderColor: '#ef4444' }}>
          <h3 style={{ color: '#f87171' }}>Time Vermelho (Rival)</h3>
          <div className="arena-slots-grid">
            {enemySlots.map((slot) => {
              const card = slot.occupant;
              return (
                <div
                  key={slot.index}
                  className="arena-slot-card"
                  style={{
                    borderColor: '#ef4444',
                    cursor: card ? 'pointer' : 'default',
                  }}
                  onClick={() => {
                    if (!card) return;
                    const idx = enemyTeam.findIndex((c) => c.id === card.id);
                    if (idx !== -1) setSelectedTargetIndex(idx);
                  }}
                >
                  <div className="arena-slot-header">
                    <span>Espaço {slot.index + 1}</span>
                  </div>
                  {card ? (
                    <>
                      <strong style={{ color: '#fca5a5' }}>{card.name}</strong>
                      <p className="arena-slot-stats">
                        HP {card.currentHp}/{card.maxHp} · EA {card.currentCe}/{card.maxCe}
                      </p>
                      <p className="arena-slot-stats">Clique para expandir deck ({card.skills.length} técnicas)</p>
                    </>
                  ) : (
                    <p className="arena-slot-empty">Sem ocupante ou derrotado.</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {expandedSheet && (
        <section
          className="portal-card"
          style={{
            marginTop: 16,
            borderColor: expandedSheet.team === 'player' ? '#3b82f6' : '#ef4444',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ color: expandedSheet.team === 'player' ? '#60a5fa' : '#f87171', margin: 0 }}>
              Deck Expandido: {expandedSheet.characterName} ({expandedSheet.team === 'player' ? 'Time Azul' : 'Time Vermelho'})
            </h3>
            <button type="button" className="portal-btn" onClick={() => setExpandedDeck(null)}>
              Fechar
            </button>
          </div>
          {expandedSheet.defeated && (
            <p className="portal-error">HP zerado — esta carta está bloqueada e não pode jogar.</p>
          )}
          <h4>Técnicas ({expandedSheet.techniques.length})</h4>
          <div className="arena-expanded-cards-grid">
            {expandedDeck?.card.skills.map((skill) => {
              const technique = expandedSheet.techniques.find((card) => card.id === skill.id);
              return (
                <JjkCard
                  key={skill.id}
                  title={skill.name}
                  categoryLabel={skill.isKokusenEligible ? 'KOKUSEN' : 'TÉCNICA'}
                  mainBadgeValue={skill.ceCost}
                  subBadgeTop={skill.damage}
                  subBadgeBottom={technique?.cooldownRemaining ? `${technique.cooldownRemaining}t` : `${technique?.cooldownMax ?? 1} CD`}
                  pipsCount={skill.isKokusenEligible ? 5 : 3}
                  imageUrl={skill.imageUrl}
                  artInitials={skill.name.slice(0, 2).toUpperCase()}
                  artSubtitle={expandedDeck?.card.name}
                  accentColor={expandedDeck?.card.accentColor ?? (expandedSheet.team === 'player' ? '#60a5fa' : '#f87171')}
                  description={skill.description}
                  footerCode={`EA ${skill.ceCost} | DMG ${skill.damage}${skill.heal ? ` | HEAL ${skill.heal}` : ''}`}
                />
              );
            })}
          </div>
          <h4>Itens ({expandedDeck?.card.equippedItems.length})</h4>
          {expandedDeck?.card.equippedItems.length === 0 ? (
            <p className="portal-muted">Nenhum equipamento fixo neste deck.</p>
          ) : (
            <div className="arena-expanded-cards-grid">
              {expandedDeck?.card.equippedItems.map((item) => (
                <JjkCard
                  key={item.id}
                  title={item.name}
                  categoryLabel="ITEM"
                  mainBadgeValue="ITEM"
                  subBadgeTop={item.slotType}
                  subBadgeBottom="EQUIPADO"
                  pipsCount={1}
                  imageUrl={item.imageUrl}
                  artInitials={item.name.slice(0, 2).toUpperCase()}
                  artSubtitle={expandedDeck?.card.name}
                  accentColor={expandedDeck?.card.accentColor ?? '#facc15'}
                  description={item.effectSummary}
                  footerCode={`SLOT ${item.slotType.toUpperCase()}`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {benchQueue.length > 0 && (
        <section className="arena-bench-panel">
          <h3>Reserva / Posicionamento Gradual</h3>
          <div className="arena-bench-list">
            {benchQueue.map((card) => {
              const isDead = card.currentHp <= 0 || defeatedIds.includes(card.id);
              const firstOpenSlot = playerSlots.find((s) => s.index < slotCap && s.occupant === null);
              return (
                <div key={card.id} className="arena-bench-item">
                  <span>{card.name} (HP {card.currentHp}/{card.maxHp})</span>
                  <button
                    type="button"
                    disabled={isDead || !hasEmptyPlayerSlot || !firstOpenSlot || Boolean(battleOver)}
                    onClick={() => firstOpenSlot && handleDeployBenchCharacter(card.id, firstOpenSlot.index)}
                  >
                    {isDead
                      ? 'Bloqueado (HP 0)'
                      : firstOpenSlot
                        ? `Entrar no Espaço ${firstOpenSlot.index + 1}`
                        : 'Sem espaço'}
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
          <label htmlFor="attacker-select">Atuante (Azul):</label>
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


        {activeAttacker && (
          <section className="arena-hand-panel" style={{ marginBottom: 14 }}>
            <div className="arena-hand-header">
              <h3>
                Todas as Habilidades & Itens de {activeAttacker.name} ({activeAttacker.skills.length} t?cnicas ? {activeAttacker.equippedItems.length} itens)
              </h3>
              <div className="arena-hand-stats">
                <span>EA: {activeAttacker.currentCe}/{activeAttacker.maxCe}</span>
              </div>
            </div>
            <div className="arena-hand-grid">
              {activeAttacker.skills.map((skill, idx) => {
                const fullCardId = `${activeAttacker.id}__${skill.id}`;
                const cd = Math.max(
                  cooldowns[activeAttacker.id]?.[skill.id] ?? 0,
                  cooldowns[activeAttacker.id]?.[fullCardId] ?? 0
                );
                const canCast =
                  !battleOver &&
                  activeAttacker.currentHp > 0 &&
                  activeAttacker.currentCe >= skill.ceCost &&
                  cd === 0;

                return (
                  <div key={skill.id} className="arena-hand-card-wrap">
                    <JjkCard
                      title={skill.name}
                      categoryLabel={cd > 0 ? `CD ${cd}T` : skill.isKokusenEligible ? 'KOKUSEN' : 'HABILIDADE'}
                      mainBadgeValue={skill.ceCost}
                      subBadgeTop={skill.damage}
                      subBadgeBottom={skill.heal ?? 0}
                      description={skill.description}
                      footerCode={`EA ${skill.ceCost} | DMG ${skill.damage}${cd > 0 ? ` | CD ${cd}T` : ' | PRONTA'}`}
                      accentColor={skill.isKokusenEligible ? '#38bdf8' : '#3b82f6'}
                      imageUrl={skill.imageUrl ?? activeAttacker.imageUrl}
                      artInitials={skill.name.slice(0, 2).toUpperCase()}
                      artSubtitle={activeAttacker.name}
                      disabled={!canCast}
                      onClick={() => handleUseSkill(idx, skill.id)}
                    />
                  </div>
                );
              })}

              {activeAttacker.equippedItems.map((item) => {
                const itemCdKey = `item__${item.id}`;
                const cd = cooldowns[activeAttacker.id]?.[itemCdKey] ?? 0;
                const canUseItem = !battleOver && activeAttacker.currentHp > 0 && cd === 0;

                return (
                  <div key={item.id} className="arena-hand-card-wrap">
                    <JjkCard
                      title={item.name}
                      categoryLabel={cd > 0 ? `CD ${cd}T` : 'ITEM'}
                      mainBadgeValue="ITEM"
                      subBadgeTop={item.slotType}
                      subBadgeBottom={cd > 0 ? `${cd}T` : 'USAR'}
                      pipsCount={1}
                      description={item.effectSummary}
                      footerCode={`${activeAttacker.name} ? ${cd > 0 ? `RECARGA ${cd}T` : 'PRONTA'}`}
                      accentColor="#facc15"
                      imageUrl={item.imageUrl}
                      artInitials={item.name.slice(0, 2).toUpperCase()}
                      artSubtitle={activeAttacker.name}
                      disabled={!canUseItem}
                      onClick={() => handleUseEquippedItem(item)}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="arena-hand-panel">
          <div className="arena-hand-header">
            <h3>Mão de Técnicas ({deckState.hand.length})</h3>
            <div className="arena-hand-stats">
              <span>Compra: {deckState.drawPile.length}</span>
              <span>Descarte: {deckState.discardPile.length}</span>
            </div>
          </div>
          <div className="arena-hand-grid">
            {deckState.hand.map((card, idx) => {
              const isDead = defeatedIds.includes(card.ownerId);
              const activeOwner = !isDead
                ? playerSlots
                    .map((s) => s.occupant)
                    .find((c) => c && c.id === card.ownerId && c.currentHp > 0)
                : undefined;
              const cd = activeOwner ? cooldowns[activeOwner.id]?.[card.id] ?? 0 : 0;
              const canCast = Boolean(activeOwner && activeOwner.currentCe >= card.ceCost && cd === 0);

              return (
                <div key={`${card.id}-${idx}`} className="arena-hand-card-wrap">
                  <JjkCard
                    title={card.name}
                    categoryLabel={cd > 0 ? `CD ${cd}T` : 'TÉCNICA'}
                    mainBadgeValue={card.ceCost}
                    subBadgeTop={card.damage}
                    subBadgeBottom={card.heal ?? 0}
                    description={card.description}
                    footerCode={`${card.ownerName} · ${isDead ? 'BLOQUEADO (HP 0)' : activeOwner ? 'EM CAMPO' : 'FORA DE CAMPO'}`}
                    accentColor="#3b82f6"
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
          {displayLogs.map((entry, idx) => (
            <li key={`${idx}-${entry.slice(0, 12)}`}>{entry}</li>
          ))}
        </ul>
      </section>
    </section>
  );
};

export default BattleArena;
