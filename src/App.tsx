import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { BattleMode, CharacterCard, PlayerProfile } from './types/jjk';
import { INITIAL_ROSTER } from './data/roster';
import { PlayerRegistration } from './components/PlayerRegistration';
import { AdminSaasPanel } from './components/AdminSaasPanel';
import { isSupabaseConfigured } from './lib/supabase';
import { renewActiveTokenIfNeeded, saveActiveTokenSession } from './engine/inviteStore';
import {
  AboutScreen,
  CreateRoomScreen,
  HomeScreen,
  JoinRoomScreen,
} from './components/PortalScreens';
import {
  createGameRoomAsync,
  fetchRoomsRemoteFirst,
  joinGameRoomAsync,
  loadRooms,
  type GameRoom,
} from './engine/roomStore';
import {
  subscribeToRoomRealtime,
  updateRoomStatusAndState,
  type PvpBroadcastEvent,
  type RoomRealtimeSubscription,
} from './engine/roomRealtime';
import {
  fetchHistoryRemoteFirst,
  readLocalHistory,
  readLocalProfile,
  recordMatchHistory,
  syncPlayerProfile,
  type MatchHistoryEntry,
} from './engine/profileStore';
import { dealRandomDecks } from './engine/deckBuilder';
import { modeSlotCap } from './engine/battleRules';
import './App.css';

const RoomLobby = lazy(() => import('./components/RoomLobby'));
const RosterPage = lazy(() =>
  import('./components/RosterPage').then((m) => ({ default: m.RosterPage }))
);
const DecksInspector = lazy(() => import('./components/DecksInspector'));
const BattleArena = lazy(() => import('./components/BattleArena'));

type ActiveTab =
  | 'home'
  | 'create-room'
  | 'join-room'
  | 'lobby'
  | 'roster'
  | 'decks'
  | 'arena'
  | 'history'
  | 'about'
  | 'admin';

interface FrozenMatchTeams {
  player: CharacterCard[];
  enemy: CharacterCard[];
}

export function App() {
  const isAdmin = (candidate: PlayerProfile) =>
    candidate.role === 'admin' ||
    (!isSupabaseConfigured &&
      ['ben? tk', 'bene tk', 'geraldo'].some((tag) =>
        candidate.username.toLowerCase().includes(tag)
      ));
  const [profile, setProfile] = useState<PlayerProfile | null>(() => readLocalProfile());
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [rooms, setRooms] = useState<GameRoom[]>(() => loadRooms());
  const [activeRoom, setActiveRoom] = useState<GameRoom | null>(null);
  const [battleMode, setBattleMode] = useState<BattleMode>('5v5');
  const [matchSessionId, setMatchSessionId] = useState(0);
  const [matchTeams, setMatchTeams] = useState<FrozenMatchTeams | null>(null);
  const [pvpEvents, setPvpEvents] = useState<PvpBroadcastEvent[]>([]);
  const realtimeSubRef = useRef<RoomRealtimeSubscription | null>(null);
  const [history, setHistory] = useState<MatchHistoryEntry[]>(() => {
    const initial = readLocalProfile();
    return initial ? readLocalHistory(initial.id) : [];
  });

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;

    void (async () => {
      const [syncedProfile, remoteRooms, remoteHistory] = await Promise.all([
        syncPlayerProfile(profile),
        fetchRoomsRemoteFirst(),
        fetchHistoryRemoteFirst(profile.id),
      ]);
      if (cancelled) return;
      setProfile(syncedProfile);
      setRooms(remoteRooms);
      setHistory(remoteHistory);
    })();

    return () => {
      cancelled = true;
    };
  }, [profile]);

  useEffect(() => {
    if (!profile || !activeRoom) {
      if (realtimeSubRef.current) {
        void realtimeSubRef.current.unsubscribe();
        realtimeSubRef.current = null;
      }
      return;
    }

    const sub = subscribeToRoomRealtime({
      roomId: activeRoom.id,
      currentUsername: profile.username,
      onRoomUpdated: (snapshot) => {
        setActiveRoom((prev) =>
          prev
            ? {
                ...prev,
                mode: snapshot.mode,
                players: snapshot.players,
                ownerUsername: snapshot.ownerUsername,
              }
            : prev
        );
        setBattleMode(snapshot.mode);
      },
      onPvpEvent: (event) => {
        setPvpEvents((prev) => [event, ...prev].slice(0, 40));
        if (event.type === 'match_start') {
          const isSenderHost = event.sender === activeRoom.ownerUsername;
          const myTeam = isSenderHost ? event.guestTeam : event.hostTeam;
          const oppTeam = isSenderHost ? event.hostTeam : event.guestTeam;
          setBattleMode(event.mode);
          setMatchTeams({
            player: myTeam.map((c) => structuredClone(c)),
            enemy: oppTeam.map((c) => structuredClone(c)),
          });
          setMatchSessionId((prev) => prev + 1);
          setActiveTab('arena');
        }
      },
    });

    realtimeSubRef.current = sub;

    return () => {
      void sub.unsubscribe();
      if (realtimeSubRef.current === sub) {
        realtimeSubRef.current = null;
      }
    };
  }, [profile, activeRoom]);


  useEffect(() => {
    const checkToken = () => {
      void renewActiveTokenIfNeeded(Boolean(profile));
    };
    checkToken();
    const intervalId = window.setInterval(checkToken, 5 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [profile]);

  if (!profile) {
    return (
      <main className="app-shell">
        <PlayerRegistration
          onProfileReady={(p) => {
            setProfile(p);
            setHistory(readLocalHistory(p.id));
            setActiveTab('home');
          }}
        />
      </main>
    );
  }

  const cap = modeSlotCap(battleMode);
  const effectiveTab: ActiveTab =
    activeTab === 'lobby' && !activeRoom ? 'home' : activeTab;

  const handleLogout = () => {
    saveActiveTokenSession(null);
    setMatchTeams(null);
    setActiveRoom(null);
    setProfile(null);
    setActiveTab('home');
  };

  const handleCreateRoom = async (input: { name: string; mode: BattleMode; password: string }) => {
    const res = await createGameRoomAsync({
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

  const handleJoinRoom = async (roomId: string, password: string) => {
    const res = await joinGameRoomAsync(roomId, password, profile.username);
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
      void updateRoomStatusAndState(activeRoom.id, { mode });
    }
  };

  const startBattle = (mode: BattleMode) => {
    const nextCap = modeSlotCap(mode);
    const manualTeam = profile.selectedTeamIds
      .map((id) => INITIAL_ROSTER.find((c) => c.id === id))
      .filter((c): c is CharacterCard => Boolean(c))
      .map((c) => structuredClone(c));

    const frozenPlayer =
      manualTeam.length > 0 ? manualTeam : dealRandomDecks(INITIAL_ROSTER, nextCap);
    const frozenEnemy = dealRandomDecks(INITIAL_ROSTER, nextCap);

    setBattleMode(mode);
    setMatchTeams({ player: frozenPlayer, enemy: frozenEnemy });
    setMatchSessionId((prev) => prev + 1);
    setActiveTab('arena');

    if (activeRoom && realtimeSubRef.current) {
      void updateRoomStatusAndState(activeRoom.id, {
        mode,
        status: 'playing',
        matchState: { startedBy: profile.username, mode },
      });
      void realtimeSubRef.current.sendPvpEvent({
        type: 'match_start',
        sender: profile.username,
        mode,
        hostTeam: frozenPlayer,
        guestTeam: frozenEnemy,
        timestamp: Date.now(),
      });
    }
  };

  const handleBattleEnd = (winner: 'player' | 'enemy') => {
    const updatedProfile: PlayerProfile = {
      ...profile,
      victories: profile.victories + (winner === 'player' ? 1 : 0),
      defeats: profile.defeats + (winner === 'enemy' ? 1 : 0),
    };
    setProfile(updatedProfile);
    void syncPlayerProfile(updatedProfile);

    void recordMatchHistory({
      profileId: profile.id,
      roomId: activeRoom?.id ?? null,
      roomName: activeRoom?.name ?? 'Partida Rápida',
      mode: battleMode,
      winner,
      currentHistory: history,
    }).then((nextHistory) => {
      setHistory(nextHistory);
    });
  };

  return (
    <main className="app-shell">
      <nav className="app-navbar">
        <button
          type="button"
          className={`app-nav-btn ${effectiveTab === 'home' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('home')}
        >
          Início
        </button>
        {activeRoom && (
          <button
            type="button"
            className={`app-nav-btn ${effectiveTab === 'lobby' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('lobby')}
          >
            Lobby ({activeRoom.name})
          </button>
        )}
        <button
          type="button"
          className={`app-nav-btn ${effectiveTab === 'decks' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('decks')}
        >
          Decks
        </button>
        <button
          type="button"
          className={`app-nav-btn ${effectiveTab === 'history' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Histórico
        </button>
        <button
          type="button"
          className={`app-nav-btn ${effectiveTab === 'about' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('about')}
        >
          Sobre
        </button>
        {isAdmin(profile) && (
          <button
            type="button"
            className={`app-nav-btn ${effectiveTab === 'admin' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('admin')}
          >
            Painel ADM
          </button>
        )}
        <button
          type="button"
          className="app-nav-btn"
          onClick={handleLogout}
        >
          Logout
        </button>
      </nav>

      {effectiveTab === 'home' && (
        <>
          <HomeScreen
            profile={profile}
            activeRoom={activeRoom}
            roomsCount={rooms.length}
            onGoCreateRoom={() => setActiveTab('create-room')}
            onGoJoinRoom={() => {
              void fetchRoomsRemoteFirst().then(setRooms);
              setActiveTab('join-room');
            }}
            onGoDecks={() => setActiveTab('decks')}
            onGoAbout={() => setActiveTab('about')}
            onOpenLobby={() => setActiveTab('lobby')}
            onLogout={handleLogout}
          />
        </>
      )}

      {effectiveTab === 'admin' && isAdmin(profile) && (
        <AdminSaasPanel adminUsername={profile.username} />
      )}

      {effectiveTab === 'create-room' && (
        <CreateRoomScreen
          onCreateRoom={handleCreateRoom}
          onBackHome={() => setActiveTab('home')}
        />
      )}

      {effectiveTab === 'join-room' && (
        <JoinRoomScreen
          rooms={rooms}
          onJoinRoom={handleJoinRoom}
          onBackHome={() => setActiveTab('home')}
        />
      )}

      <Suspense fallback={<div className="portal-card">Carregando tela...</div>}>
        {effectiveTab === 'lobby' && activeRoom && (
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

        {effectiveTab === 'roster' && (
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
              void syncPlayerProfile(nextProfile);
            }}
            onProceedToArena={() => startBattle(battleMode)}
          />
        )}

        {effectiveTab === 'decks' && <DecksInspector roster={INITIAL_ROSTER} />}

        {effectiveTab === 'arena' && matchTeams && (
          <BattleArena
            key={`${battleMode}-${activeRoom?.id ?? 'quick'}-${matchSessionId}`}
            battleMode={battleMode}
            playerInitialTeam={matchTeams.player}
            enemyInitialTeam={matchTeams.enemy}
            onBattleEnd={handleBattleEnd}
            roomId={activeRoom?.id}
            currentUsername={profile.username}
            isHost={activeRoom?.ownerUsername === profile.username}
            onSendPvpEvent={(ev) => {
              const payload = { ...ev, timestamp: Date.now() } as PvpBroadcastEvent;
              return realtimeSubRef.current?.sendPvpEvent(payload);
            }}
            pvpEvents={pvpEvents}
          />
        )}
      </Suspense>

      {effectiveTab === 'history' && (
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

      {effectiveTab === 'about' && <AboutScreen onBackHome={() => setActiveTab('home')} />}
    </main>
  );
}

export default App;
