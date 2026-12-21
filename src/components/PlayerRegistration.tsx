import React, { useState } from 'react';
import type { PlayerProfile } from '../types/jjk';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { readLocalProfile, syncPlayerProfile } from '../engine/profileStore';
import { redeemInviteCode } from '../engine/inviteStore';

interface PlayerRegistrationProps {
  onProfileReady: (profile: PlayerProfile) => void;
}

export const PlayerRegistration: React.FC<PlayerRegistrationProps> = ({ onProfileReady }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();
    const cleanUser = username.trim() || cleanEmail.split('@')[0] || 'Feiticeiro';

    if (!cleanEmail.includes('@')) {
      setError('Informe um e-mail válido.');
      return;
    }
    if (cleanPass.length < 6) {
      setError('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    if (mode === 'signup') {
      if (cleanUser.length < 3) {
        setError('Escolha um apelido com pelo menos 3 caracteres.');
        return;
      }
      const inviteRes = await redeemInviteCode(inviteCode, cleanUser);
      if (!inviteRes.ok) {
        setError(inviteRes.error);
        return;
      }
    }

    if (!isSupabaseConfigured || !supabase) {
      const local = readLocalProfile();
      const fallbackProfile: PlayerProfile = local ?? {
        id: `local-${cleanEmail}`,
        username: cleanUser,
        selectedTeamIds: [],
        selectedDeckCardIds: [],
        victories: 0,
        defeats: 0,
      };
      const synced = await syncPlayerProfile(fallbackProfile);
      onProfileReady(synced);
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password: cleanPass,
          options: { data: { username: cleanUser } },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (!data.session && data.user) {
          setInfo('Convite validado e conta criada! Confirme o e-mail para entrar.');
          setMode('login');
          return;
        }

        if (data.user) {
          const synced = await syncPlayerProfile({
            id: data.user.id,
            username: cleanUser,
            selectedTeamIds: [],
            selectedDeckCardIds: [],
            victories: 0,
            defeats: 0,
          });
          onProfileReady(synced);
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPass,
        });

        if (signInError || !data.user) {
          setError(signInError?.message ?? 'E-mail ou senha inválidos.');
          return;
        }

        const { data: existing } = await supabase
          .from('player_profiles')
          .select('id, username, selected_team_ids, selected_deck_card_ids, victories, defeats')
          .eq('id', data.user.id)
          .maybeSingle();

        const metaUsername =
          typeof data.user.user_metadata?.username === 'string'
            ? data.user.user_metadata.username
            : cleanUser;

        const baseProfile: PlayerProfile = existing
          ? {
              id: String(existing.id),
              username: String(existing.username),
              selectedTeamIds: Array.isArray(existing.selected_team_ids)
                ? (existing.selected_team_ids as string[])
                : [],
              selectedDeckCardIds: Array.isArray(existing.selected_deck_card_ids)
                ? (existing.selected_deck_card_ids as string[])
                : [],
              victories: Number(existing.victories ?? 0),
              defeats: Number(existing.defeats ?? 0),
            }
          : {
              id: data.user.id,
              username: metaUsername,
              selectedTeamIds: [],
              selectedDeckCardIds: [],
              victories: 0,
              defeats: 0,
            };

        const synced = await syncPlayerProfile(baseProfile);
        onProfileReady(synced);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="portal-card" style={{ maxWidth: 440, margin: '32px auto' }}>
      <header className="portal-header">
        <div>
          <span className="portal-eyebrow">JJK CARD RPG · BETA FECHADO</span>
          <h2>{mode === 'login' ? 'Entrar com E-mail' : 'Criar Conta com Convite'}</h2>
          <p className="portal-muted">
            {mode === 'login'
              ? 'Use seu e-mail cadastrado para acessar o tabuleiro.'
              : 'Insira o código de convite recebido para liberar seu cadastro.'}
          </p>
        </div>
      </header>

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className={`portal-btn ${mode === 'login' ? 'portal-btn--primary' : ''}`}
          onClick={() => {
            setMode('login');
            setError(null);
          }}
        >
          Já tenho conta
        </button>
        <button
          type="button"
          className={`portal-btn ${mode === 'signup' ? 'portal-btn--primary' : ''}`}
          onClick={() => {
            setMode('signup');
            setError(null);
          }}
        >
          Tenho um convite
        </button>
      </div>

      <form className="portal-form" onSubmit={handleSubmit}>
        {mode === 'signup' && (
          <>
            <label>
              Código de Convite
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="Ex.: JJK-7K9M-2P4X"
                required
              />
            </label>

            <label>
              Apelido no Jogo
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex.: Bené Tk"
                required
              />
            </label>
          </>
        )}

        <label>
          E-mail
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@email.com"
            required
          />
        </label>

        <label>
          Senha
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo de 6 caracteres"
            required
          />
        </label>

        {error && <p className="portal-error">{error}</p>}
        {info && <p style={{ color: '#7ed957', margin: 0, fontSize: '0.9rem' }}>{info}</p>}

        <button type="submit" className="portal-btn portal-btn--primary" disabled={loading}>
          {loading ? 'Validando...' : mode === 'login' ? 'Entrar' : 'Validar Convite e Criar Conta'}
        </button>
      </form>
    </section>
  );
};
