import { useState } from 'react';
import type { BattleMode, PlayerProfile } from './types/jjk';
import { INITIAL_ROSTER } from './data/roster';
import { PlayerRegistration } from './components/PlayerRegistration';
import { RosterPage } from './components/RosterPage';
import { RoomLobby } from './components/RoomLobby';
import { DecksInspector } from './components/DecksInspector';
import { BattleArena } from './components/BattleArena';
import {
  AboutScreen,
  CreateRoomScreen,
  HomeScreen,
  JoinRoomScreen,
} from './components/PortalScreens';
import {
  createGameRoom,
  joinGameRoom,
  loadRooms,
  type GameRoom,
} from './engine/roomStore';
import { dealRandomDecks } from './engine/deckBuilder';
import { modeSlotCap } from './engine/battleRules';
import './App.css';

type ActiveTab =
  | 'home'
  | 'create-room'
  | 'join-room'
  | 'lobby'
  | 'roster'
  | 'decks'
  | 'arena'
  | 'history'
  | 'about';

interface MatchHistoryEntry {
  id: string;
  date: string;
  mode: BattleMode;
  roomName: string;
  winner: 'player' | 'enemy';
}

const HISTORY_KEY_PREFIX = 'jjk_card_rpg_history_';
const PROFILE_KEY = 'JJK_CARD_RPG_PLAYER_PROFILE';

function readInitialProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as PlayerProfile) : null;
  } catch {
    return null;
  }
}

function readProfileHistory(profileId: string): MatchHistoryEntry[] {
  try {
    const raw = localStorage.getItem(`${HISTORY_KEY_PREFIX}${profileId}`);
    return raw ? (JSON.parse(raw) as MatchHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [profile, setProfile] = useState<PlayerProfile | null>(() => readInitialProfile());
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [rooms, setRooms] = useState<GameRoom[]>(() => loadRooms());
  const [activeRoom, setActiveRoom] = useState<GameRoom | null>(null);
  const [battleMode, setBattleMode] = useState<BattleMode>('5v5');
  const [inBattle, setInBattle] = useState(false);
  const [history, setHistory] = useState<MatchHistoryEntry[]>(() => {
    const initial = readInitialProfile();
    return initial ? readProfileHistory(initial.id) : [];
  });

  if (!profile) {
    return (
      <main className="app-shell">
        <PlayerRegistration
          onProfileReady={(p) => {
            setProfile(p);
            setHistory(readProfileHistory(p.id));
            setActiveTab('home');
          }}
        />
      </main>
    );
  }

  const handleLogout = () => {
    setInBattle(false);
    setActiveRoom(null);
    setProfile(null);
    setActiveTab('home');
  };

  const handleCreateRoom = (input: { name: string; mode: BattleMode; password: string }) => {
    const res = createGameRoom({
      ...input,
      ownerUsername: profile.username,
    });
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    setRooms(res.rooms);
    setActiveRoom(res.room);
    setBattleMode(res.room.mode);
    setActiveTab('lobby');
    return { ok: true };
  };

  const handleJoinRoom = (roomId: string, password: string) => {
    const res = joinGameRoom(roomId, password, profile.username);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    setRooms(res.rooms);
    setActiveRoom(res.room);
    setBattleMode(res.room.mode);
    setActiveTab('lobby');
    return { ok: true };
  };

  const handleSelectRoomMode = (mode: BattleMode) => {
    setBattleMode(mode);
    if (activeRoom) {
      setActiveRoom({ ...activeRoom, mode });
    }
  };

  const startBattle = (mode: BattleMode) => {
    setBattleMode(mode);
    setInBattle(true);
    setActiveTab('arena');
  };

  const handleBattleEnd = (winner: 'player' | 'enemy') => {
    const updatedProfile: PlayerProfile = {
      ...profile,
      victories: profile.victories + (winner === 'player' ? 1 : 0),
      defeats: profile.defeats + (winner === 'enemy' ? 1 : 0),
    };
    setProfile(updatedProfile);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(updatedProfile));

    const entry: MatchHistoryEntry = {
      id: `match-${Date.now()}`,
      date: new Date().toLocaleString('pt-BR'),
      mode: battleMode,
      roomName: activeRoom?.name ?? 'Partida Rápida',
      winner,
    };
    const nextHistory = [entry, ...history];
    setHistory(nextHistory);
    localStorage.setItem(`${HISTORY_KEY_PREFIX}${profile.id}`, JSON.stringify(nextHistory));
  };

  const cap = modeSlotCap(battleMode);
  const manualTeam = profile.selectedTeamIds
    .map((id) => INITIAL_ROSTER.find((c) => c.id === id))
    .filter((c): c is (typeof INITIAL_ROSTER)[number] => Boolean(c));

  const playerTeam =
    manualTeam.length > 0 ? manualTeam : dealRandomDecks(INITIAL_ROSTER, cap);
  const enemyTeam = dealRandomDecks(INITIAL_ROSTER, cap);

  return (
    <main className="app-shell">
      <nav className="app-navbar">
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'home' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('home')}
        >
          Início
        </button>
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'create-room' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('create-room')}
        >
          Criar Sala
        </button>
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'join-room' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('join-room')}
        >
          Entrar em Sala
        </button>
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'lobby' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('lobby')}
        >
          Lobby
        </button>
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'decks' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('decks')}
        >
          Decks
        </button>
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'history' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Histórico
        </button>
        <button
          type="button"
          className={`app-nav-btn ${activeTab === 'about' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('about')}
        >
          Sobre
        </button>
        <button
          type="button"
          className="app-nav-btn"
          onClick={handleLogout}
        >
          Logout
        </button>
      </nav>

      {activeTab === 'home' && (
        <HomeScreen
          profile={profile}
          activeRoom={activeRoom}
          roomsCount={rooms.length}
          onGoCreateRoom={() => setActiveTab('create-room')}
          onGoJoinRoom={() => setActiveTab('join-room')}
          onGoDecks={() => setActiveTab('decks')}
          onGoAbout={() => setActiveTab('about')}
          onOpenLobby={() => setActiveTab('lobby')}
          onLogout={handleLogout}
        />
      )}

      {activeTab === 'create-room' && (
        <CreateRoomScreen
          onCreateRoom={handleCreateRoom}
          onBackHome={() => setActiveTab('home')}
        />
      )}

      {activeTab === 'join-room' && (
        <JoinRoomScreen
          rooms={rooms}
          onJoinRoom={handleJoinRoom}
          onBackHome={() => setActiveTab('home')}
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
          onSwitchAccount={handleLogout}
        />
      )}

      {activeTab === 'roster' && (
        <RosterPage
  selectedIds={profile.selectedTeamIds}
  maxSlots={cap}
  onToggleCharacter={(id) => {
    const exists = profile.selectedTeamIds.includes(id);
    const nextIds = exists
      ? profile.selectedTeamIds.filter((item) => item !== id)
      : profile.selectedTeamIds.length < cap
        ? [...profile.selectedTeamIds, id]
        : profile.selectedTeamIds;
    const nextProfile = { ...profile, selectedTeamIds: nextIds };
    setProfile(nextProfile);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
  }}
  onProceedToArena={() => startBattle(battleMode)}
/>
      )}

      {activeTab === 'decks' && <DecksInspector roster={INITIAL_ROSTER} />}

      {activeTab === 'arena' && (
        <BattleArena
          key={`${battleMode}-${activeRoom?.id ?? 'quick'}-${inBattle}`}
          battleMode={battleMode}
          playerInitialTeam={playerTeam}
          enemyInitialTeam={enemyTeam}
          onBattleEnd={handleBattleEnd}
        />
      )}

      {activeTab === 'history' && (
        <section className="portal-card">
          <h2>Histórico de Partidas ({history.length})</h2>
          {history.length === 0 ? (
            <p className="portal-muted">Nenhuma partida registrada ainda para {profile.username}.</p>
          ) : (
            <ul className="portal-about-list">
              {history.map((item) => (
                <li key={item.id}>
                  <strong>{item.winner === 'player' ? 'Vitória' : 'Derrota'}</strong> · {item.roomName} ({item.mode}) — {item.date}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {activeTab === 'about' && <AboutScreen onBackHome={() => setActiveTab('home')} />}
    </main>
  );
}

export default App;
