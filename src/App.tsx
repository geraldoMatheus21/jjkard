import React, { useState } from 'react';
import type { PlayerProfile, CharacterCard, BattleMode } from './types/jjk';
import { INITIAL_ROSTER } from './data/roster';
import { PlayerRegistration } from './components/PlayerRegistration';
import { BattleArena } from './components/BattleArena';
import './App.css';

export const App: React.FC = () => {
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [battleMode, setBattleMode] = useState<BattleMode>('1v1');
  const [inBattle, setInBattle] = useState(false);
  const [playerTeam, setPlayerTeam] = useState<CharacterCard[]>([]);
  const [enemyTeam, setEnemyTeam] = useState<CharacterCard[]>([]);

  const startBattle = (mode: BattleMode) => {
    if (!profile) return;
    setBattleMode(mode);

    const teamCount = mode === '1v1' ? 1 : 2;
    const pCards: CharacterCard[] = profile.selectedTeamIds.slice(0, teamCount).map(id => {
      const found = INITIAL_ROSTER.find(c => c.id === id) || INITIAL_ROSTER[0];
      return JSON.parse(JSON.stringify(found));
    });

    const enemyCandidates = mode === '1v1' ? ['mahito'] : ['choso', 'eso'];
    const eCards: CharacterCard[] = enemyCandidates.map(id => {
      const found = INITIAL_ROSTER.find(c => c.id === id) || INITIAL_ROSTER[2];
      return JSON.parse(JSON.stringify(found));
    });

    setPlayerTeam(pCards);
    setEnemyTeam(eCards);
    setInBattle(true);
  };

  const handleBattleEnd = (winner: 'player' | 'enemy') => {
    if (!profile) return;
    const updated: PlayerProfile = {
      ...profile,
      victories: winner === 'player' ? profile.victories + 1 : profile.victories,
      defeats: winner === 'enemy' ? profile.defeats + 1 : profile.defeats
    };
    localStorage.setItem('JJK_CARD_RPG_PLAYER_PROFILE', JSON.stringify(updated));
    setProfile(updated);
  };

  if (!profile) {
    return <PlayerRegistration onProfileReady={setProfile} />;
  }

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
              <button onClick={() => startBattle('1v1')} className="app-btn-mode-1v1">Entrar 1v1</button>
              <button onClick={() => startBattle('2v2')} className="app-btn-mode-2v2">Entrar 2v2</button>
            </>
          ) : (
            <button onClick={() => setInBattle(false)} className="app-btn-leave">Abandonar Cortina</button>
          )}
        </div>
      </header>

      <main>
        {inBattle ? (
          <BattleArena
            battleMode={battleMode}
            playerInitialTeam={playerTeam}
            enemyInitialTeam={enemyTeam}
            onBattleEnd={handleBattleEnd}
          />
        ) : (
          <PlayerRegistration onProfileReady={setProfile} />
        )}
      </main>
    </div>
  );
};

export default App;

