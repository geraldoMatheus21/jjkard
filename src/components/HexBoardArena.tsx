import React, { useMemo, useState } from 'react';
import './HexBoardArena.css';
import type { CharacterCard } from '../types/jjk';
import {
  type ArenaMode,
  type HexCombatant,
  type HexCoord,
  buildInitialHexCombatants,
  canAttackOnHex,
  canMoveOnHex,
  getHexBoardConfig,
  hexKey,
  getAttacksForHexUnit,
  getHexWinner,
  isHexAlive,
  toggleAlliance,
} from '../engine/hexArena';

interface HexBoardArenaProps {
  roster: CharacterCard[];
  playerDeck?: CharacterCard[];
  enemyDeck?: CharacterCard[];
  onAttackTarget?: (attackerId: string, targetId: string, range: number) => void;
}

function hexPoints(cx: number, cy: number, radius: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

export const HexBoardArena: React.FC<HexBoardArenaProps> = ({
  roster,
  playerDeck,
  enemyDeck,
  onAttackTarget,
}) => {
  const deckLookup = useMemo(() => {
    const map = new Map<string, CharacterCard>();
    for (const card of [...(playerDeck ?? []), ...(enemyDeck ?? [])]) {
      map.set(card.id, card);
    }
    return map;
  }, [playerDeck, enemyDeck]);

  const [mode, setMode] = useState<ArenaMode>('culling-game');
  const [playerCount, setPlayerCount] = useState<number>(6);
  const [combatants, setCombatants] = useState<HexCombatant[]>(() =>
    buildInitialHexCombatants(
      roster.slice(0, 6).map((c) => ({
        id: c.id,
        name: c.name,
        hp: c.currentHp,
        ce: c.currentCe,
        attack: c.attack,
      })),
      'culling-game'
    )
  );
  const [selectedId, setSelectedId] = useState<string>(() => combatants[0]?.characterId ?? '');
  const [selectedAttackId, setSelectedAttackId] = useState<string>('base-punch');
  const [logs, setLogs] = useState<string[]>(['Jogo do Abate iniciado: sem times fixos, alian?as livres.']);

  const config = useMemo(() => getHexBoardConfig(mode, playerCount), [mode, playerCount]);
  const winnerLabel = useMemo(() => getHexWinner(combatants), [combatants]);
  const selectedUnit = useMemo(
    () => combatants.find((c) => c.characterId === selectedId) ?? combatants[0],
    [combatants, selectedId]
  );

  const occupiedMap = useMemo(() => {
    const map = new Map<string, HexCombatant>();
    for (const unit of combatants) {
      map.set(hexKey(unit.coord), unit);
    }
    return map;
  }, [combatants]);

  const occupiedKeys = useMemo(() => new Set(occupiedMap.keys()), [occupiedMap]);

  const resetBoard = (nextMode: ArenaMode, nextCount: number) => {
    const slice = roster.slice(0, nextMode === 'culling-game' ? nextCount : getHexBoardConfig(nextMode, nextCount).maxPlayers);
    const nextUnits = buildInitialHexCombatants(
      slice.map((c) => ({
        id: c.id,
        name: c.name,
        hp: c.currentHp,
        ce: c.currentCe,
        attack: c.attack,
      })),
      nextMode
    );
    setMode(nextMode);
    setPlayerCount(slice.length);
    setCombatants(nextUnits);
    setSelectedId(nextUnits[0]?.characterId ?? '');
    setLogs([`Tabuleiro ajustado (${nextMode}, ${slice.length} jogadores).`]);
  };

  const handleHexClick = (coord: HexCoord) => {
    if (!selectedUnit) return;
    const occupant = occupiedMap.get(hexKey(coord));

    const availableAttacks = getAttacksForHexUnit(selectedUnit);
    const attackAction =
      availableAttacks.find((a) => a.id === selectedAttackId) ?? availableAttacks[0];
    const activeRange = attackAction?.range ?? 1;

    if (occupant && occupant.characterId !== selectedUnit.characterId) {
      if (!isHexAlive(selectedUnit)) {
        setLogs((prev) => [`?? ${selectedUnit.name} est? fora de combate (KO).`, ...prev]);
        return;
      }
      if (!canAttackOnHex(selectedUnit, occupant, activeRange)) {
        setLogs((prev) => [
          `?? ${selectedUnit.name} n?o pode atacar ${occupant.name} (aliado ou fora do alcance ${activeRange}).`,
          ...prev,
        ]);
        return;
      }

      const isYuji = /yuji|itadori/i.test(selectedUnit.name);
      const isMaki = /maki/i.test(selectedUnit.name);
      const ceCost = isMaki ? 0 : (attackAction?.ceCost ?? 0);

      if (selectedUnit.ce < ceCost) {
        setLogs((prev) => [
          `? EA insuficiente para ${attackAction?.label ?? 'golpe'} (${selectedUnit.ce}/${ceCost}).`,
          ...prev,
        ]);
        return;
      }

      const rollBuf = new Uint32Array(1);
      crypto.getRandomValues(rollBuf);
      const roll = rollBuf[0] / 0x100000000;
      const kokusenChance = isMaki
        ? 0
        : (isYuji ? 0.6 : 0.25) + (attackAction?.kokusenBonus ?? 0);
      const hitKokusen = roll < kokusenChance;
      const rawDmg = Math.round(selectedUnit.attack * 0.5) + (attackAction?.baseDamage ?? 14);
      const finalDmg = hitKokusen ? Math.round(rawDmg * 2.5) : rawDmg;
      const nextHp = Math.max(0, occupant.hp - finalDmg);

      setCombatants((prev) =>
        prev.map((u) => {
          if (u.characterId === selectedUnit.characterId) {
            return { ...u, ce: Math.max(0, u.ce - ceCost) };
          }
          if (u.characterId === occupant.characterId) {
            return { ...u, hp: nextHp };
          }
          return u;
        })
      );

      onAttackTarget?.(selectedUnit.characterId, occupant.characterId, activeRange);
      setLogs((prev) => [
        `${hitKokusen ? '? KOKUSEN! ' : '?? '}${selectedUnit.name} usou ${attackAction?.label ?? 'golpe'} em ${occupant.name} (-${finalDmg} HP, -${ceCost} EA)${nextHp === 0 ? ' ? KO!' : ''}.`,
        ...prev,
      ]);
      return;
    }

    if (!canMoveOnHex(selectedUnit, coord, occupiedKeys)) {
      setLogs((prev) => [
        !isHexAlive(selectedUnit)
          ? `?? ${selectedUnit.name} est? fora de combate (KO).`
          : selectedUnit.isMarked
            ? `?? ${selectedUnit.name} est? marcado e n?o pode se mover.`
            : `? Casa (${coord.r},${coord.c}) fora do alcance ou ocupada.`,
        ...prev,
      ]);
      return;
    }

    setCombatants((prev) =>
      prev.map((u) => (u.characterId === selectedUnit.characterId ? { ...u, coord } : u))
    );
    setLogs((prev) => [`?? ${selectedUnit.name} moveu para (${coord.r},${coord.c}).`, ...prev]);
  };

  const handleToggleMark = () => {
    if (!selectedUnit) return;
    setCombatants((prev) =>
      prev.map((u) =>
        u.characterId === selectedUnit.characterId ? { ...u, isMarked: !u.isMarked } : u
      )
    );
  };

  const handleToggleAllianceWith = (targetId: string) => {
    if (!selectedUnit || selectedUnit.characterId === targetId) return;
    setCombatants((prev) => toggleAlliance(prev, selectedUnit.characterId, targetId));
    const targetName = combatants.find((c) => c.characterId === targetId)?.name ?? targetId;
    const wasAllied = selectedUnit.alliedIds.includes(targetId);
    setLogs((prev) => [
      wasAllied
        ? `?? ${selectedUnit.name} quebrou alian?a com ${targetName}.`
        : `?? ${selectedUnit.name} aliou-se a ${targetName}.`,
      ...prev,
    ]);
  };

  const radius = 34;
  const width = config.cols * radius * 1.8 + 80;
  const height = config.rows * radius * 1.65 + 80;

  return (
    <section className="hex-arena-panel">
      <span data-deck-count={deckLookup.size} style={{ display: 'none' }} />
      <div className="hex-arena-header">
        <strong>Arena Hex ? Jogo do Abate</strong>
        <label>
          Modo:
          <select value={mode} onChange={(e) => resetBoard(e.target.value as ArenaMode, playerCount)}>
            <option value="culling-game">Jogo do Abate (at? 6)</option>
            <option value="1v1">1v1</option>
            <option value="2v2">2v2</option>
            <option value="5v5">5v5</option>
          </select>
        </label>
        {mode === 'culling-game' && (
          <label>
            Jogadores:
            <select
              value={playerCount}
              onChange={(e) => resetBoard('culling-game', Number(e.target.value))}
            >
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
        {winnerLabel && (
        <div className="hex-winner-banner">
          <strong>?? Fim do Jogo do Abate: {winnerLabel}</strong>
          <button type="button" onClick={() => resetBoard(mode, playerCount)}>
            Reiniciar Abate
          </button>
        </div>
      )}
      {selectedUnit && (
          <label>
            Golpe / Alcance:
            <select value={selectedAttackId} onChange={(e) => setSelectedAttackId(e.target.value)}>
              {getAttacksForHexUnit(selectedUnit).map((atk) => (
                <option key={atk.id} value={atk.id}>
                  {atk.label} ({atk.range} hex ? {atk.baseDamage} dmg)
                </option>
              ))}
            </select>
          </label>
        )}
        {selectedUnit && (
          <button type="button" onClick={handleToggleMark}>
            {selectedUnit.isMarked ? 'Desmarcar pe?a' : 'Marcar pe?a'}
          </button>
        )}
      </div>

      <div className="hex-svg-wrap" style={{ position: 'relative', overflowX: 'auto' }}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          {Array.from({ length: config.rows }, (_, r) =>
            Array.from({ length: config.cols }, (__, c) => {
              const coord = { r, c };
              const cx = 50 + c * radius * 1.75 + (r % 2 === 1 ? radius * 0.875 : 0);
              const cy = 50 + r * radius * 1.5;
              const occupant = occupiedMap.get(hexKey(coord));
              const reachable =
                selectedUnit && !occupant && canMoveOnHex(selectedUnit, coord, occupiedKeys);
              const activeAttackRange = selectedUnit
                ? (getAttacksForHexUnit(selectedUnit).find((a) => a.id === selectedAttackId)?.range ?? 1)
                : 1;
              const inAttackRange =
                selectedUnit &&
                occupant &&
                occupant.characterId !== selectedUnit.characterId &&
                canAttackOnHex(selectedUnit, occupant, activeAttackRange);

              const fill = occupant
                ? occupant.characterId === selectedUnit?.characterId
                  ? '#2563eb'
                  : inAttackRange
                    ? '#dc2626'
                    : '#334155'
                : reachable
                  ? '#0f766e'
                  : '#1e293b';

              return (
                <g key={hexKey(coord)} onClick={() => handleHexClick(coord)} style={{ cursor: 'pointer' }}>
                  <polygon
                    points={hexPoints(cx, cy, radius - 2)}
                    fill={fill}
                    stroke="#94a3b8"
                    strokeWidth={1.5}
                  />
                </g>
              );
            })
          )}
        </svg>

        {combatants.map((unit) => {
          const left = 50 + unit.coord.c * radius * 1.75 + (unit.coord.r % 2 === 1 ? radius * 0.875 : 0);
          const top = 50 + unit.coord.r * radius * 1.5;
          return (
            <button
              key={unit.characterId}
              type="button"
              onClick={() => setSelectedId(unit.characterId)}
              style={{
                position: 'absolute',
                left,
                top,
                transform: 'translate(-50%, -50%)',
                padding: '2px 6px',
                fontSize: 11,
                borderRadius: 6,
                border: unit.isMarked ? '2px solid #facc15' : '1px solid #e2e8f0',
                background: '#0f172a',
                color: '#f8fafc',
                cursor: 'pointer',
              }}
            >
              {unit.name}
            </button>
          );
        })}
      </div>

      {selectedUnit && (
        <div className="hex-alliances-bar">
          <span>Alian?as de {selectedUnit.name}:</span>
          {combatants
            .filter((c) => c.characterId !== selectedUnit.characterId)
            .map((other) => {
              const allied = selectedUnit.alliedIds.includes(other.characterId);
              return (
                <button
                  key={other.characterId}
                  type="button"
                  onClick={() => handleToggleAllianceWith(other.characterId)}
                >
                  {allied ? `Quebrar: ${other.name}` : `Aliar: ${other.name}`}
                </button>
              );
            })}
        </div>
      )}

      <ul>
        {logs.slice(0, 6).map((line, idx) => (
          <li key={idx}>{line}</li>
        ))}
      </ul>
    </section>
  );
};
