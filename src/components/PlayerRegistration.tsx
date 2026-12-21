import { fileToAvatarDataUrl } from '../utils/imageStorage';

const loadSavedProfileSafe = () => {
  try {
    const raw = localStorage.getItem('jjk_profile') || localStorage.getItem('jjk-card-rpg:profile');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
 import React, { useState } from 'react';
import type { CharacterCard, PlayerProfile } from '../types/jjk';
import { INITIAL_ROSTER } from '../data/roster';
import './PlayerRegistration.css';

interface PlayerRegistrationProps {
  roster?: CharacterCard[];
  initialProfile?: PlayerProfile | null;
  onProfileReady: (profile: PlayerProfile) => void;
}

const PROFILES_LIST_KEY = 'JJK_CARD_RPG_PROFILES_LIST';
const ACTIVE_PROFILE_KEY = 'JJK_CARD_RPG_PLAYER_PROFILE';

function loadSavedProfiles(): PlayerProfile[] {
  try {
    const rawList = localStorage.getItem(PROFILES_LIST_KEY);
    if (rawList) {
      const parsed = JSON.parse(rawList);
      if (Array.isArray(parsed)) return parsed as PlayerProfile[];
    }
    const singleRaw = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (singleRaw) {
      const single = JSON.parse(singleRaw) as PlayerProfile;
      return single?.id ? [single] : [];
    }
  } catch {
    return [];
  }
  return [];
}

function saveProfilesList(profiles: PlayerProfile[], active: PlayerProfile) {
  localStorage.setItem(PROFILES_LIST_KEY, JSON.stringify(profiles));
  localStorage.setItem(ACTIVE_PROFILE_KEY, JSON.stringify(active));
}

export const PlayerRegistration: React.FC<PlayerRegistrationProps> = ({
  roster = INITIAL_ROSTER,
  initialProfile = null,
  onProfileReady,
}) => {
  const [savedProfiles, setSavedProfiles] = useState<PlayerProfile[]>(() => loadSavedProfiles());
  const [avatarUrl, setAvatarUrl] = useState<string>(() => loadSavedProfileSafe()?.avatarUrl ?? '');
  const [profileAccent, setProfileAccent] = useState<string>(() => loadSavedProfileSafe()?.profileAccent ?? '#7c9cff');
  const [mode, setMode] = useState<'login' | 'create'>(() =>
    loadSavedProfiles().length > 0 && !initialProfile ? 'login' : 'create'
  );

  const [username, setUsername] = useState(() => initialProfile?.username ?? '');
  const [selectedIds, setSelectedIds] = useState<string[]>(
    () => initialProfile?.selectedTeamIds ?? roster.slice(0, 3).map((c) => c.id)
  );
  const [errorMsg, setErrorMsg] = useState('');

  const toggleCharacter = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  };

  const handleQuickLogin = (profile: PlayerProfile) => {
    saveProfilesList(savedProfiles, profile);
    onProfileReady(profile);
  };

  const handleDeleteProfile = (id: string) => {
    const filtered = savedProfiles.filter((p) => p.id !== id);
    setSavedProfiles(filtered);
    localStorage.setItem(PROFILES_LIST_KEY, JSON.stringify(filtered));
    if (filtered.length === 0) {
      localStorage.removeItem(ACTIVE_PROFILE_KEY);
      setMode('create');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (trimmed.length < 2) {
      setErrorMsg('Informe um nome de feiticeiro com pelo menos 2 letras.');
      return;
    }

    const existing = savedProfiles.find(
      (p) => p.username.toLowerCase() === trimmed.toLowerCase()
    );

    const profile: PlayerProfile = existing
      ? {
          ...existing,
          username: trimmed,
          selectedTeamIds: selectedIds.length > 0 ? selectedIds : existing.selectedTeamIds,
        }
      : {
          id: `sorcerer-${Date.now()}`,
          username: trimmed,
          createdAt: new Date().toISOString(),
          selectedTeamIds: selectedIds.length > 0 ? selectedIds : [roster[0].id],
          victories: 0,
          defeats: 0,
        };

    const nextList = existing
      ? savedProfiles.map((p) => (p.id === existing.id ? profile : p))
      : [profile, ...savedProfiles];

    setSavedProfiles(nextList);
    saveProfilesList(nextList, profile);
    setErrorMsg('');
    onProfileReady(profile);
  };
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await fileToAvatarDataUrl(file);
    setAvatarUrl(compressed);
  };

  return (
    <section className="auth-root">
      <header className="auth-header">
        <div>
          <h2>Portal da Escola Técnica Jujutsu</h2>
          <p className="auth-subtitle">
            Entre com um feiticeiro salvo ou registre uma nova ficha para acessar o Lobby.
          </p>
        </div>

        <div className="auth-mode-switch">
          <button
            type="button"
            className={`auth-tab-btn ${mode === 'login' ? 'is-active' : ''}`}
            disabled={savedProfiles.length === 0}
            onClick={() => setMode('login')}
          >
            Entrar ({savedProfiles.length})
          </button>
          <button
            type="button"
            className={`auth-tab-btn ${mode === 'create' ? 'is-active' : ''}`}
            onClick={() => setMode('create')}
          >
            {initialProfile ? 'Editar Ficha' : 'Novo Feiticeiro'}
          </button>
        </div>
      </header>

      {mode === 'login' && savedProfiles.length > 0 ? (
        <div className="auth-profiles-grid">
          {savedProfiles.map((p) => (
            <div key={p.id} className="auth-profile-card">
              <div>
                <strong>{p.username}</strong>
                <p className="auth-profile-meta">
                  {p.victories}V / {p.defeats}D · {p.selectedTeamIds.length} carta(s) no deck
                </p>
              </div>
              <div className="auth-profile-actions">
                <button
                  type="button"
                  className="auth-primary-btn"
                  onClick={() => handleQuickLogin(p)}
                >
                  Entrar no Lobby
                </button>
                <button
                  type="button"
                  className="auth-danger-btn"
                  onClick={() => handleDeleteProfile(p.id)}
                >
                  Excluir
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-label">
            Nome do Feiticeiro
            <input
              type="text"
              className="auth-input"
              placeholder="Ex.: Bené Tk, Megumi, Nanami..."
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>

          <div className="auth-team-picker">
            <span className="auth-label">
              Equipe inicial (até 5 cartas para o modo 5v5 · selecionadas: {selectedIds.length}/5)
            </span>
            <div className="auth-cards-grid">
              {roster.map((card) => {
                const active = selectedIds.includes(card.id);
                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`auth-card-pill ${active ? 'is-selected' : ''}`}
                    onClick={() => toggleCharacter(card.id)}
                  >
                    <strong>{card.name}</strong>
                    <small>
                      Grau {card.grade} · {card.usesCeMitigation ? `EA ${card.maxCe}` : `Def. Esp. ${card.specialDefense}`}
                    </small>
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && <p className="auth-error">{errorMsg}</p>}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '10px 0' }}>
          <label style={{ fontSize: '0.88rem', fontWeight: 600 }}>
            Foto de Perfil (opcional)
            <input type="file" accept="image/*" onChange={handleAvatarUpload} style={{ display: 'block', marginTop: 4 }} />
          </label>
          {avatarUrl && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img src={avatarUrl} alt="Pr?via do avatar" style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: `2px solid ${profileAccent}` }} />
              <button type="button" onClick={() => setAvatarUrl('')}>Remover foto</button>
            </div>
          )}
          <label style={{ fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            Cor da moldura:
            <input type="color" value={profileAccent} onChange={(e) => setProfileAccent(e.target.value)} />
          </label>
        </div>
        <button type="submit" className="auth-primary-btn">
            Salvar e Ir para o Lobby
          </button>
        </form>
      )}
    </section>
  );
};

export default PlayerRegistration;

