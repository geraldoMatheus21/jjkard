import React from 'react';
import type { BattleMode, PlayerProfile } from '../types/jjk';
import './RoomLobby.css';

interface RoomLobbyProps {
  profile: PlayerProfile;
  battleMode: BattleMode;
  onSelectMode: (mode: BattleMode) => void;
  onEnterMatch: (mode: BattleMode) => void;
  onSwitchAccount: () => void;
}

const MODE_DETAILS: Record<BattleMode, { title: string; summary: string }> = {
  '1v1': {
    title: 'Duelo 1v1',
    summary: '1 espaço por lado. Confronto direto para testar sinergias e mitigação.',
  },
  '2v2': {
    title: 'Duplas 2v2',
    summary: '2 espaços por lado. Coordenação de linha de frente e suporte.',
  },
  '5v5': {
    title: 'Guerra de Feiticeiros 5v5',
    summary: '5 espaços por lado com implantação gradual, reserva e ritual da Utahime.',
  },
};

export const RoomLobby: React.FC<RoomLobbyProps> = ({
  profile,
  battleMode,
  onSelectMode,
  onEnterMatch,
  onSwitchAccount,
}) => {
  return (
    <section className="lobby-root">
      <header className="lobby-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={`Avatar de ${profile.username}`}
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                objectFit: 'cover',
                border: `2px solid ${profile.profileAccent || '#7c9cff'}`,
              }}
            />
          ) : (
            <div className="lobby-mode-pill">{profile.username.slice(0, 2).toUpperCase()}</div>
          )}
          <div>
          <h2>Lobby da Cortina</h2>
          <p className="lobby-subtitle">
            Feiticeiro conectado: <strong>{profile.username}</strong> · {profile.victories}V / {profile.defeats}D
          </p>
          </div>
        </div>
        <button type="button" className="lobby-secondary-btn" onClick={onSwitchAccount}>
          Trocar / Editar Perfil
        </button>
      </header>

      <div className="lobby-modes-grid">
        {(['1v1', '2v2', '5v5'] as BattleMode[]).map((mode) => {
          const info = MODE_DETAILS[mode];
          const isSelected = battleMode === mode;
          return (
            <button
              key={mode}
              type="button"
              className={`lobby-mode-card ${isSelected ? 'is-selected' : ''}`}
              onClick={() => {
                onSelectMode(mode);
                onEnterMatch(mode);
              }}
            >
              <div className="lobby-mode-top">
                <strong>{info.title}</strong>
                <span className="lobby-mode-pill">{mode}</span>
              </div>
              <p>{info.summary}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default RoomLobby;
