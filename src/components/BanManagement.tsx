import React, { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface ManagedProfile {
  id: string;
  username: string;
  banned: boolean;
}

const LOCAL_BANS_KEY = 'JJK_CARD_RPG_LOCAL_BANS';

export const BanManagement: React.FC = () => {
  const [profiles, setProfiles] = useState<ManagedProfile[]>([]);
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadProfiles = async () => {
    setError(null);
    if (isSupabaseConfigured && supabase) {
      const { data, error: loadError } = await supabase
        .from('player_profiles')
        .select('id, username, banned')
        .neq('role', 'admin');
      if (loadError) {
        setError(loadError.message);
        return;
      }
      setProfiles((data ?? []).map((item) => ({
        id: String(item.id),
        username: String(item.username),
        banned: Boolean(item.banned),
      })));
      return;
    }

    const banned = JSON.parse(localStorage.getItem(LOCAL_BANS_KEY) ?? '[]') as string[];
    setProfiles(banned.map((name) => ({ id: name, username: name, banned: true })));
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        if (active) await loadProfiles();
      } catch {
        // mantem estado atual em caso de falha de rede
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setBanned = async (profile: ManagedProfile, banned: boolean) => {
    setError(null);
    if (isSupabaseConfigured && supabase) {
      const { error: updateError } = await supabase
        .from('player_profiles')
        .update({ banned })
        .eq('id', profile.id);
      if (updateError) {
        setError(updateError.message);
        return;
      }
    } else {
      const bannedNames = JSON.parse(localStorage.getItem(LOCAL_BANS_KEY) ?? '[]') as string[];
      const next = banned
        ? Array.from(new Set([...bannedNames, profile.username]))
        : bannedNames.filter((name) => name !== profile.username);
      localStorage.setItem(LOCAL_BANS_KEY, JSON.stringify(next));
    }
    await loadProfiles();
  };

  const banByUsername = async (banned: boolean) => {
    const cleanName = username.trim();
    if (!cleanName) {
      setError('Informe o nome do jogador.');
      return;
    }
    const profile = profiles.find((item) => item.username.toLowerCase() === cleanName.toLowerCase());
    if (profile) {
      await setBanned(profile, banned);
    } else if (!isSupabaseConfigured) {
      const localProfile = { id: cleanName, username: cleanName, banned };
      await setBanned(localProfile, banned);
    } else {
      setError('Jogador não encontrado.');
    }
    setUsername('');
  };

  return (
    <section className="portal-card">
      <h3>Banimentos</h3>
      <p className="portal-muted">Bloqueie ou reative contas de jogadores.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="Nome do jogador"
        />
        <button type="button" className="portal-btn portal-btn--primary" onClick={() => void banByUsername(true)}>
          Banir
        </button>
        <button type="button" className="portal-btn" onClick={() => void banByUsername(false)}>
          Reativar
        </button>
      </div>
      {error && <p className="portal-error">{error}</p>}
      <ul className="portal-about-list" style={{ marginTop: 14 }}>
        {profiles.map((profile) => (
          <li key={profile.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span>{profile.username}</span>
            {isSupabaseConfigured ? (
              <button
                type="button"
                className="portal-btn"
                onClick={() => void setBanned(profile, !profile.banned)}
              >
                {profile.banned ? 'Reativar' : 'Banir'}
              </button>
            ) : (
              <button type="button" className="portal-btn" onClick={() => void setBanned(profile, false)}>
                Remover banimento
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};
