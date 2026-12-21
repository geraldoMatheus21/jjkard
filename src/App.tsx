import React, { useState } from 'react';
import type { PlayerProfile, CharacterCard, BattleMode } from './types/jjk';
import { INITIAL_ROSTER } from './data/roster';
import { modeSlotCap } from './engine/battleRules';
import { PlayerRegistration } from './components/PlayerRegistration';
import { RosterPage } from './components/RosterPage';
import { RoomLobby } from './components/RoomLobby';
import { DecksInspector } from './components/DecksInspector';
import { BattleArena } from './components/BattleArena';
import { MatchHistoryPage, type MatchLogEntry } from './components/MatchHistoryPage';
import './App.css';

type ActiveTab = 'registration' | 'lobby' | 'roster' | 'decks' | 'arena' | 'history';

const PROFILE_KEY = 'JJK_CARD_RPG_PLAYER_PROFILE';
const HISTORY_KEY_PREFIX = 'JJK_CARD_RPG_MATCH_HISTORY_';

function loadProfileHistory(profileId: string): MatchLogEntry[] {
  const raw = localStorage.getItem(`${HISTORY_KEY_PREFIX}${profileId}`);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MatchLogEntry[]) : [];
  } catch {
    return [];
  }
}

export const App: React.FC = () => {
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('registration');
  const [battleMode, setBattleMode] = useState<BattleMode>('1v1');
  const [inBattle, setInBattle] = useState(false);
  const [playerTeam, setPlayerTeam] = useState<CharacterCard[]>([]);
  const [enemyTeam, setEnemyTeam] = useState<CharacterCard[]>([]);
  const [history, setHistory] = useState<MatchLogEntry[]>([]);

  const persistProfile = (next: PlayerProfile) => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    setProfile(next);
  };

  const handleProfileReady = (nextProfile: PlayerProfile) => {
    persistProfile(nextProfile);
    setHistory(loadProfileHistory(nextProfile.id));
    setActiveTab('lobby');
  };

  const handleSelectRoomMode = (mode: BattleMode) => {
    setBattleMode(mode);
    if (!profile) return;
    const cap = modeSlotCap(mode);
    if (profile.selectedTeamIds.length > cap) {
      persistProfile({
        ...profile,
        selectedTeamIds: profile.selectedTeamIds.slice(0, cap),
      });
    }
  };

  const handleToggleCharacter = (id: string) => {
    if (!profile) return;
    const maxSlots = modeSlotCap(battleMode);
    const exists = profile.selectedTeamIds.includes(id);
    const nextIds = exists
      ? profile.selectedTeamIds.filter((item) => item !== id)
      : profile.selectedTeamIds.length >= maxSlots
        ? profile.selectedTeamIds
        : [...profile.selectedTeamIds, id];

    persistProfile({ ...profile, selectedTeamIds: nextIds });
  };

  const startBattle = (mode: BattleMode) => {
    if (!profile) return;
    setBattleMode(mode);

    const teamCount = modeSlotCap(mode);
    const baseIds = profile.selectedTeamIds.length > 0
      ? profile.selectedTeamIds
      : [INITIAL_ROSTER[0].id];

    const pCards: CharacterCard[] = baseIds.slice(0, teamCount).map((id) => {
      const found = INITIAL_ROSTER.find((c) => c.id === id) || INITIAL_ROSTER[0];
      return structuredClone(found);
    });

    const enemyCandidates =
      mode === '1v1'
        ? ['mahito']
        : mode === '2v2'
          ? ['choso', 'eso']
          : ['mahito', 'choso', 'eso', 'kechizu', 'hanami'];

    const eCards: CharacterCard[] = enemyCandidates.map((id) => {
      const found = INITIAL_ROSTER.find((c) => c.id === id) || INITIAL_ROSTER[2];
      return structuredClone(found);
    });

    setPlayerTeam(pCards);
    setEnemyTeam(eCards);
    setInBattle(true);
    setActiveTab('arena');
  };

  const handleBattleEnd = (winner: 'player' | 'enemy') => {
    if (!profile) return;
    const updated: PlayerProfile = {
      ...profile,
      victories: winner === 'player' ? profile.victories + 1 : profile.victories,
      defeats: winner === 'enemy' ? profile.defeats + 1 : profile.defeats,
    };
    persistProfile(updated);

    const entry: MatchLogEntry = {
      id: `match_${Date.now()}`,
      mode: battleMode,
      result: winner === 'player' ? 'WIN' : 'LOSS',
      timestamp: new Date().toLocaleString('pt-BR'),
    };
    setHistory((prev) => {
      const next = [entry, ...prev];
      localStorage.setItem(`${HISTORY_KEY_PREFIX}${profile.id}`, JSON.stringify(next));
      return next;
    });
  };

  const handleClearHistory = () => {
    if (profile) {
      localStorage.removeItem(`${HISTORY_KEY_PREFIX}${profile.id}`);
    }
    setHistory([]);
  };

  if (!profile) {
    return (
      <PlayerRegistration
        roster={INITIAL_ROSTER}
        onProfileReady={handleProfileReady}
      />
    );
  }

  const slotCap = modeSlotCap(battleMode);

  return (
    <div className="app-container">
      <header className="app-header">
        <div>
          <h1 className="app-title">Jujutsu Kaisen Card RPG — Arena</h1>
          <p className="app-profile-info">
            Jogador: <strong>{profile.username}</strong> | Vitórias: {profile.victories} | Derrotas: {profile.defeats}
          </p>
        </div>
        <div className="app-header-actions">
          {!inBattle ? (
            <>
              <label className="app-profile-info" htmlFor="room-mode-select">
                Modo da sala:
              </label>
              <select
                id="room-mode-select"
                className="arena-enemy-select"
                value={battleMode}
                onChange={(e) => handleSelectRoomMode(e.target.value as BattleMode)}
              >
                <option value="1v1">1v1</option>
                <option value="2v2">2v2</option>
                <option value="5v5">5v5</option>
              </select>
              <button onClick={() => startBattle(battleMode)} className="app-btn-mode-1v1">
                Abrir {battleMode}
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setInBattle(false);
                setActiveTab('lobby');
              }}
              className="app-btn-leave"
            >
              Abandonar Cortina
            </button>
          )}
        </div>
      </header>

      <nav className="app-nav">
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'lobby' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('lobby')}
        >
          Lobby
        </button>
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'registration' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('registration')}
        >
          Cadastro
        </button>
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'roster' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('roster')}
        >
          Elenco ({profile.selectedTeamIds.length}/{slotCap})
        </button>
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'arena' ? 'is-active' : ''}`}
          disabled={!inBattle}
          onClick={() => setActiveTab('arena')}
        >
          Arena
        </button>
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'history' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Histórico ({history.length})
        </button>
      </nav>

      <main>
        {activeTab === 'registration' && (
          <PlayerRegistration
            roster={INITIAL_ROSTER}
            initialProfile={profile}
            onProfileReady={handleProfileReady}
          />
        )}
        {activeTab === 'lobby' && (
          <RoomLobby
            profile={profile}
            roster={INITIAL_ROSTER}
            battleMode={battleMode}
            onSelectMode={handleSelectRoomMode}
            onOpenRoster={() => setActiveTab('roster')}
            onEnterMatch={() => startBattle(battleMode)}
            onSwitchAccount={() => {
              setInBattle(false);
              setProfile(null);
              setHistory([]);
              setActiveTab('registration');
            }}
          />
        )}
        {activeTab === 'roster' && (
          <RosterPage
            selectedIds={profile.selectedTeamIds}
            maxSlots={slotCap}
            onToggleCharacter={handleToggleCharacter}
            onProceedToArena={() => startBattle(battleMode)}
          />
        )}
        {activeTab === 'arena' && inBattle && (
          <BattleArena
            battleMode={battleMode}
            playerInitialTeam={playerTeam}
            enemyInitialTeam={enemyTeam}
            onBattleEnd={handleBattleEnd}
          />
        )}
        {activeTab === 'decks' && <DecksInspector roster={INITIAL_ROSTER} />}
        {activeTab === 'history' && (
          <MatchHistoryPage
            profile={profile}
            entries={history}
            onClearHistory={handleClearHistory}
          />
        )}
      </main>
    </div>
  );
};

export default App;

