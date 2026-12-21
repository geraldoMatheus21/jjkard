import { DeckItemCircle } from './ItemsTab';
import { ITEM_CARDS, rollBattleItemDrop, type ItemCard } from '../data/itemCards';
import { TOSAMA_ITEM } from '../data/tosamaItem';
import { isHeavenlyRestriction } from '../engine/heavenlyRestriction';
import React, { useMemo, useState } from 'react';
import type { BattleMode, BoardItem, BoardSlot, CharacterCard } from '../types/jjk';
import type { PvpBroadcastEvent } from '../engine/roomRealtime';
import {
  checkChosoGriefAscension,
  equipItemToCharacter,
  executeAttack,
  pickAiAction,
  grantAlternatingItem,
  modeSlotCap,
  ensureUniversalCombatLoadout,
  processTurnEnd,
} from '../engine/battleRules';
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
  const [ceInfusionEnabled, setCeInfusionEnabled] = useState(true);
  const [skillCeOverrides, setSkillCeOverrides] = useState<Record<string, boolean>>({});
  const toggleSkillCeOverride = (attackerId: string, skillId: string) => {
    const key = `${attackerId}:${skillId}`;
    setSkillCeOverrides((prev) => ({ ...prev, [key]: !(prev[key] ?? ceInfusionEnabled) }));
  };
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
  const [inventoryNotification, setInventoryNotification] = useState<string | null>(null);
  const [cornerItem, setCornerItem] = useState<ItemCard>(() => ITEM_CARDS[0]);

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
          typeof ev.action?.summary === 'string' ? ev.action.summary : 'Ação recebida do oponente.';
        return `PvP (${ev.sender} · T${ev.turn}): ${actionLabel}`;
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
    appendLogs([`📌 ${card.name} entrou em campo no espaço ${targetSlotIndex + 1} (turno ${turn}).`]);
  };

  const handleEquipInventoryItem = (itemId: string, targetId: string) => {
    if (battleOver || defeatedIds.includes(targetId)) return;
    const result = equipItemToCharacter(playerTeam, inventory, targetId, itemId);
    setPlayerSlots(syncTeamIntoSlots(playerSlots, result.updatedTeam, turn));
    setInventory(result.updatedInventory);
    setInventoryNotification(`${result.message} O item foi equipado.`);
    appendLogs([result.message]);
  };

  function isMartialOrPertinentSkill(skill: { name?: string; ceCost?: number }, maxCe: number): boolean {
    if (maxCe <= 0) return false;
    const cost = skill.ceCost ?? 0;
    return cost <= 2 || /punho|golpe|marcial|soco|chute|arte|divergente|arma|corpo/i.test(skill.name ?? '');
  }

  const isMakiZeroCe = (card?: { id?: string; name?: string; maxCe?: number }) =>
    Boolean(card && (card.id === 'maki' || /maki/i.test(card.name ?? '') || (card.maxCe ?? 0) <= 0));

  const equipWeaponToCharacter = (characterId: string, itemId: string) => {
    if (typeof handleEquipInventoryItem === 'function') {
      handleEquipInventoryItem(itemId, characterId);
      return;
    }
    setInventoryNotification(`Ferramenta ${itemId} equipada em ${characterId}.`);
  };

  const handleRollCornerItem = () => {
    if (battleOver) return;
    const rolled = rollBattleItemDrop(ITEM_CARDS);
    if (!rolled) return;
    setCornerItem(rolled);
    setInventoryNotification(`${rolled.name} (${rolled.gradeLevel} · +${rolled.bonusDamage}) sorteado na arena.`);
    appendLogs([`🎲 Item sorteado no canto da arena: ${rolled.name} (${rolled.gradeLevel}, +${rolled.bonusDamage} dano).`]);
  };

  const handleUseSkill = (skillIndex: number, sourceCardId?: string) => {
    if (battleOver || !activeAttacker || !activeTarget) return;
    if (activeAttacker.currentHp <= 0 || defeatedIds.includes(activeAttacker.id)) {
      appendLogs([`🚫 ${activeAttacker.name} está com HP zerado e não pode agir.`]);
      return;
    }

    const skill = activeAttacker.skills[skillIndex];
    const makiBlocksKokusen = isMakiZeroCe(activeAttacker);
    const effectiveIsKokusen = makiBlocksKokusen ? false : Boolean(skill?.isKokusenEligible);
    void effectiveIsKokusen;
    if (!skill) return;

    const cardKey = sourceCardId ?? skill.id;
    const skillKey = `${activeAttacker.id}:${skill.id}`;
    const skillPertinent = isMartialOrPertinentSkill(skill, activeAttacker.maxCe);
    const skillCeEnabled =
      activeAttacker.maxCe <= 0
        ? false
        : skillPertinent
          ? (skillCeOverrides[skillKey] ?? ceInfusionEnabled)
          : true;
    const infusionTag =
      activeAttacker.maxCe <= 0
        ? 'Sem EA'
        : skillCeEnabled
          ? 'Infusão EA: ON'
          : 'Infusão EA: OFF (físico)';
    void infusionTag;
    const canUseCe = skillCeEnabled && activeAttacker.maxCe > 0;
    const isBasicOrMartial =
      (skill.ceCost ?? 0) <= 1 ||
      /punho|golpe|marcial|soco|chute|arte/i.test(skill.name);
    const effectiveCeCost = canUseCe
      ? (skill.ceCost ?? 0)
      : isBasicOrMartial
        ? 0
        : Math.max(1, (skill.ceCost ?? 1) - 1);
    const infusionMultiplier = canUseCe ? 1.15 : isBasicOrMartial ? 0.8 : 0.65;
    void effectiveCeCost;
    void infusionMultiplier;
    const currentCd = Math.max(
      cooldowns[activeAttacker.id]?.[cardKey] ?? 0,
      cooldowns[activeAttacker.id]?.[skill.id] ?? 0
    );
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
      setInventoryNotification(`${granted.name} entrou no inventário.`);
    }

    const rolledCorner = rollBattleItemDrop(ITEM_CARDS);
    if (rolledCorner) {
      setCornerItem(rolledCorner);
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

  return (
    <section className="arena-root">
      <header className="arena-topbar">
        <div>
          <h2>
            Tabuleiro Tático · {battleMode}
            {roomId ? ` · Sala ${roomId.slice(-4)} (${isHost ? 'Host' : 'Convidado'})` : ''}
          </h2>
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

        <button
          type="button"
          className={`app-nav-btn ${ceInfusionEnabled ? 'is-active' : ''}`}
          onClick={() => setCeInfusionEnabled((prev) => !prev)}
          title="Alterna o reforço de Energia Amaldiçoada nos golpes"
        >
          EA: {ceInfusionEnabled ? 'Ligada' : 'Desligada'}
        </button>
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

      {inventoryNotification && (
        <button
          type="button"
          className="arena-inventory-toast"
          onClick={() => setInventoryNotification(null)}
          role="status"
        >
          <strong>Novo item recebido</strong>
          <span>{inventoryNotification}</span>
        </button>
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
                  className={`arena-slot-card ${isLockedByMode ? 'is-locked' : ''} ${card?.inTheZone ? 'is-kokusen-zone' : ''}`}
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
                        {card.inTheZone && (
                          <span className="arena-tag-badge">
                            ZONA ({card.zoneTurnsRemaining ?? 2}r)
                          </span>
                        )}
                        {(card.equippedItems?.length ?? 0) > 0 && (
                          <span className="arena-tag-badge">Itens: {card.equippedItems?.length ?? 0}</span>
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
                  className={`arena-slot-card ${card?.inTheZone ? 'is-kokusen-zone' : ''}`}
                  style={{
                    borderColor: '#ef4444',
                    cursor: card ? 'pointer' : 'default',
                  }}
                  onClick={() => {
                    if (!card) return;
                    const idx = enemyTeam.findIndex((c) => c.id === card.id);
                    if (idx !== -1) setSelectedTargetIndex(idx);
                    setExpandedDeck((prev) =>
                      prev?.team === 'enemy' && prev.card.id === card.id
                        ? null
                        : { team: 'enemy', card }
                    );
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

      {expandedSheet && expandedDeck && (
        <div
          className="arena-deck-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setExpandedDeck(null);
          }}
        >
          <section
            className="arena-deck-modal"
            role="dialog"
            aria-modal="true"
            style={{ borderColor: expandedSheet.team === 'player' ? '#3b82f6' : '#ef4444' }}
          >
            <header className="arena-deck-modal-header">
              <div>
                <span className="portal-eyebrow">DECK EXPANDIDO</span>
                <h2 style={{ color: expandedSheet.team === 'player' ? '#93c5fd' : '#fca5a5', margin: '4px 0 0' }}>
                  {expandedSheet.characterName}
                </h2>
              </div>
              <button type="button" className="portal-btn" onClick={() => setExpandedDeck(null)}>Fechar</button>
            </header>

            <div className="arena-deck-modal-layout">
              <aside className="arena-deck-character-panel">
                <JjkCard
                  title={expandedDeck.card.name}
                  categoryLabel={expandedSheet.team === 'player' ? 'AZUL · PERSONAGEM' : 'VERMELHO · PERSONAGEM'}
                  mainBadgeValue={expandedDeck.card.maxCe}
                  subBadgeTop={expandedDeck.card.attack}
                  subBadgeBottom={expandedDeck.card.defense}
                  pipsCount={3}
                  imageUrl={expandedDeck.card.imageUrl ?? expandedDeck.card.avatarUrl}
                  artInitials={expandedDeck.card.name.slice(0, 2).toUpperCase()}
                  artSubtitle={expandedDeck.card.affiliation}
                  accentColor={expandedSheet.team === 'player' ? '#3b82f6' : '#ef4444'}
                  description={`HP ${expandedDeck.card.currentHp}/${expandedDeck.card.maxHp} · EA ${expandedDeck.card.currentCe}/${expandedDeck.card.maxCe}`}
                  footerCode={`${expandedDeck.card.grade} · ${expandedDeck.card.id.toUpperCase()}`}
                />
                <div className="arena-deck-status">
                  <span>Controle <strong>{expandedDeck.card.control}</strong></span>
                  <span>Def. especial <strong>{expandedDeck.card.specialDefense}</strong></span>
                  <span>Técnicas <strong>{expandedDeck.card.skills.length}</strong></span>
                </div>
              </aside>

              <div className="arena-deck-skills-panel">
                <h3>Habilidades</h3>
                <div className="arena-deck-cards-grid">
                  {expandedDeck.card.skills.map((skill, skillIndex) => {
                    const skillKey = `${expandedDeck.card.id}:${skill.id}`;
                    const skillCeEnabled = skillCeOverrides[skillKey] ?? ceInfusionEnabled;
                    const showSkillCeToggle =
                      expandedSheet.team === 'player' &&
                      isMartialOrPertinentSkill(skill, expandedDeck.card.maxCe);
                    const technique = expandedSheet.techniques.find(
                      (card) => card.ownerId === expandedDeck.card.id && card.name === skill.name
                    );
                    const remaining =
                      cooldowns[expandedDeck.card.id]?.[skill.id] ??
                      technique?.cooldownRemaining ??
                      0;
                    const canUse =
                      expandedSheet.team === 'player' &&
                      !battleOver &&
                      remaining <= 0 &&
                      expandedDeck.card.currentHp > 0;
                    return (
                      <div key={skill.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {showSkillCeToggle && (
                          <button
                            type="button"
                            className={`app-nav-btn ${skillCeEnabled ? 'is-active' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSkillCeOverride(expandedDeck.card.id, skill.id);
                            }}
                          >
                            EA Skill: {skillCeEnabled ? 'ON' : 'OFF'}
                          </button>
                        )}
                        <JjkCard
                          title={skill.name}
                          categoryLabel={skill.isKokusenEligible ? 'KOKUSEN' : 'HABILIDADE'}
                          mainBadgeValue={skill.ceCost}
                          subBadgeTop={skill.damage}
                          subBadgeBottom={remaining ? `${remaining} CD` : `${technique?.cooldownMax ?? 1} CD`}
                          pipsCount={skill.isKokusenEligible ? 5 : 3}
                          imageUrl={skill.imageUrl ?? skill.cardImageUrl ?? expandedDeck.card.imageUrl ?? expandedDeck.card.avatarUrl}
                          artInitials={skill.name.slice(0, 2).toUpperCase()}
                          artSubtitle={expandedDeck.card.name}
                          accentColor={expandedSheet.team === 'player' ? '#3b82f6' : '#ef4444'}
                          description={skill.description}
                          footerCode={`${remaining ? `RECARGA ${remaining}T` : 'CLIQUE PARA ATACAR'} · EA ${skill.ceCost}`}
                          disabled={expandedSheet.team !== 'player' || !canUse}
                          onClick={() => {
                            if (!canUse) return;
                            const attackerIndex = playerTeam.findIndex((card) => card.id === expandedDeck.card.id);
                            if (attackerIndex >= 0) setSelectedAttackerIndex(attackerIndex);
                            handleUseSkill(skillIndex, skill.id);
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {expandedSheet.team === 'player' && (
                <section className="arena-popup-inventory">
                  <div className="arena-popup-inventory-header">
                    <div>
                      <span className="portal-eyebrow">INVENTÁRIO</span>
                      <h3>Cartas recebidas</h3>
                    </div>
                    {inventoryNotification && (
                      <div className="arena-inventory-notification" role="status">
                        {inventoryNotification}
                      </div>
                    )}
                  </div>
                  {inventory.length === 0 ? (
                    <p className="arena-slot-empty">Nenhuma carta no inventário.</p>
                  ) : (
                    <div className="arena-inventory-cards">
                      {inventory.map((item) => (
                        <JjkCard
                          key={item.id}
                          title={item.name}
                          categoryLabel="ITEM"
                          mainBadgeValue="ITEM"
                          subBadgeTop={item.slotType}
                          subBadgeBottom="EQUIPAR"
                          pipsCount={1}
                          artInitials={item.name.slice(0, 2).toUpperCase()}
                          artSubtitle={expandedDeck.card.name}
                          accentColor="#facc15"
                          description={item.effectSummary}
                          footerCode="CLIQUE PARA EQUIPAR"
                          disabled={Boolean(battleOver)}
                          onClick={() => handleEquipInventoryItem(item.id, expandedDeck.card.id)}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          </section>
        </div>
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
                  {activeAttacker && (
                    <button
                      type="button"
                      className="app-nav-btn"
                      onClick={() => equipWeaponToCharacter(activeAttacker.id, TOSAMA_ITEM.id)}
                    >
                      {isHeavenlyRestriction(activeAttacker) ? `Equipar ${TOSAMA_ITEM.name}` : 'Equipar Ferramenta'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div
        className="arena-item-corner"
        style={{
          position: 'fixed',
          right: 16,
          bottom: 16,
          zIndex: 40,
        }}
      >
        <DeckItemCircle item={cornerItem} onClick={handleRollCornerItem} />
      </div>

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