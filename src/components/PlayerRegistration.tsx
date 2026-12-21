import React, { useState, useEffect } from 'react';
import type { PlayerProfile } from '../types/jjk';
import { INITIAL_ROSTER } from '../data/roster';
import './PlayerRegistration.css';

interface PlayerRegistrationProps {
  onProfileReady: (profile: PlayerProfile) => void;
}

const STORAGE_KEY = 'JJK_CARD_RPG_PLAYER_PROFILE';

export const PlayerRegistration: React.FC<PlayerRegistrationProps> = ({ onProfileReady }) => {
  const [username, setUsername] = useState('');
  const [selectedCards, setSelectedCards] = useState<string[]>([]);
  const [storedProfile, setStoredProfile] = useState<PlayerProfile | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed: PlayerProfile = JSON.parse(saved);
        setStoredProfile(parsed);
        setUsername(parsed.username);
        setSelectedCards(parsed.selectedTeamIds || []);
      } catch (err) {
        console.error('Falha ao restaurar perfil:', err);
      }
    }
  }, []);

  const handleToggleCard = (cardId: string) => {
    if (selectedCards.includes(cardId)) {
      setSelectedCards(selectedCards.filter(id => id !== cardId));
    } else {
      if (selectedCards.length >= 2) {
        alert('Selecione no máximo 2 feiticeiros/maldições para compor sua dupla (suporta modos 1v1 e 2v2).');
        return;
      }
      setSelectedCards([...selectedCards, cardId]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      alert('Por favor, informe seu nome de Feiticeiro.');
      return;
    }
    if (selectedCards.length === 0) {
      alert('Selecione ao menos 1 combatente para iniciar sua jornada.');
      return;
    }

    const newProfile: PlayerProfile = {
      id: storedProfile?.id || `usr_${Date.now()}`,
      username: username.trim(),
      victories: storedProfile?.victories || 0,
      defeats: storedProfile?.defeats || 0,
      selectedTeamIds: selectedCards
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(newProfile));
    onProfileReady(newProfile);
  };

  return (
    <div className="player-reg-card">
      <h2 className="player-reg-title">Registro de Feiticeiro Jujutsu</h2>
      <p className="player-reg-description">
        Configure sua identidade de feiticeiro e monte sua dupla base. Seus dados e histórico são persistidos localmente.
      </p>

      {storedProfile && (
        <div className="player-reg-profile-badge">
          <strong>Perfil Encontrado:</strong> {storedProfile.username} | Vitórias: <span className="badge-val-win">{storedProfile.victories}</span> | Derrotas: <span className="badge-val-loss">{storedProfile.defeats}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="player-reg-field-group">
          <label className="player-reg-label">Nome do Jogador / Feiticeiro:</label>
          <input
            type="text"
            className="player-reg-input"
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="Ex: Suguru Geto"
          />
        </div>

        <div className="player-reg-field-group">
          <label className="player-reg-label">
            Selecione até 2 combatentes iniciais ({selectedCards.length}/2):
          </label>
          <div className="player-reg-roster-grid">
            {INITIAL_ROSTER.map(card => {
              const isSelected = selectedCards.includes(card.id);
              return (
                <div
                  key={card.id}
                  onClick={() => handleToggleCard(card.id)}
                  className={`player-reg-roster-card ${isSelected ? 'is-selected' : ''}`}
                >
                  <div className="player-reg-card-name">{card.name}</div>
                  <div className="player-reg-card-detail">Grau: {card.grade}</div>
                  <div className="player-reg-card-detail">HP: {card.maxHp} | CE: {card.maxCe}</div>
                </div>
              );
            })}
          </div>
        </div>

        <button type="submit" className="player-reg-submit-btn">
          Confirmar e Entrar na Cortina de Batalha
        </button>
      </form>
    </div>
  );
};
