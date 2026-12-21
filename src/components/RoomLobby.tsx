import React from 'react';
import type { BattleMode, CharacterCard, PlayerProfile } from '../types/jjk';
import { modeSlotCap } from '../engine/battleRules';
import './RoomLobby.css';

interface RoomLobbyProps {
  profile: PlayerProfile;
  roster: CharacterCard[];
  battleMode: BattleMode;
  onSelectMode: (mode: BattleMode) => void;
  onOpenRoster: () => void;
  onEnterMatch: () => void;
  onSwitchAccount: () => void;
}

const MODE_DETAILS: Record<BattleMode, { title: string; summary: string; enemyPreview: string }> = {
  '1v1': {
    title: 'Duelo 1v1',
    summary: '1 espaço por lado. Confronto direto para testar sinergias e mitigação.',
    enemyPreview: 'Mahito',
  },
  '2v2': {
    title: 'Duplas 2v2',
    summary: '2 espaços por lado. Coordenação de linha de frente e suporte.',
    enemyPreview: 'Choso + Eso',
  },
  '5v5': {
    title: 'Guerra de Feiticeiros 5v5',
    summary: '5 espaços por lado com implantação gradual, reserva e ritual da Utahime.',
    enemyPreview: 'Mahito, Choso, Eso, Kechizu e Hanami',
  },
};

export const RoomLobby: React.FC<RoomLobbyProps> = ({
  profile,
  roster,
  battleMode,
  onSelectMode,
  onOpenRoster,
  onEnterMatch,
  onSwitchAccount,
}) => {
  const cap = modeSlotCap(battleMode);
  const selectedCards = profile.selectedTeamIds
    .map((id) => roster.find((c) => c.id === id))
    .filter((c): c is CharacterCard => Boolean(c));

  const readyToEnter = selectedCards.length > 0;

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
              onClick={() => onSelectMode(mode)}
            >
              <div className="lobby-mode-top">
                <strong>{info.title}</strong>
                <span className="lobby-mode-pill">{mode}</span>
              </div>
              <p>{info.summary}</p>
              <small>Rival previsto: {info.enemyPreview}</small>
            </button>
          );
        })}
      </div>

      <section className="lobby-summary-box">
        <div>
          <h3>Equipe para {battleMode} ({selectedCards.length}/{cap})</h3>
          {selectedCards.length === 0 ? (
            <p className="lobby-empty">
              Nenhuma carta selecionada ainda — se entrar agora, o sistema usa a primeira carta do elenco como fallback.
            </p>
          ) : (
            <div className="lobby-chips">
              {selectedCards.slice(0, cap).map((card) => (
                <span key={card.id} className="lobby-chip">
                  {card.name} · {card.usesCeMitigation ? `EA ${card.maxCe}` : `Def. Esp. ${card.specialDefense}`}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="lobby-actions">
          <button type="button" className="lobby-secondary-btn" onClick={onOpenRoster}>
            Ajustar Elenco
          </button>
          <button type="button" className="lobby-primary-btn" onClick={onEnterMatch}>
            {readyToEnter ? `Entrar na Partida (${battleMode})` : `Abrir ${battleMode} com Padrão`}
          </button>
        </div>
      </section>
    </section>
  );
};

export default RoomLobby;
