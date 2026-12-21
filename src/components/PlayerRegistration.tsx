import React, { useState } from 'react';
import type { PlayerProfile } from '../types/jjk';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { readLocalProfile, syncPlayerProfile } from '../engine/profileStore';
import { redeemInviteCode, requestInviteAccess } from '../engine/inviteStore';

interface PlayerRegistrationProps {
  onProfileReady: (profile: PlayerProfile) => void;
}

const ADMIN_MASTER_CODES = ['BENE-ADMIN-2026', 'JJK-HOST-MASTER'];

export const PlayerRegistration: React.FC<PlayerRegistrationProps> = ({ onProfileReady }) => {
  const [step, setStep] = useState<'invite-gate' | 'request-invite' | 'create-account' | 'login'>(
    'invite-gate'
  );
  const [inviteCode, setInviteCode] = useState('');
  const [validatedCode, setValidatedCode] = useState<string | null>(null);

  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loginRole, setLoginRole] = useState<'player' | 'admin'>('player');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleCheckInviteGate = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = inviteCode.trim().toUpperCase();
    if (!clean || clean.length < 6) {
      setError('Cole um código de convite válido (ex.: JJK-XXXX-XXXX).');
      return;
    }
    setValidatedCode(clean);
    setStep('create-account');
  };

  const handleRequestInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await requestInviteAccess(reqName, reqEmail);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setInfo(
        `Solicitação registrada para ${reqEmail.trim().toLowerCase()}! Assim que for aprovada, você receberá o código no seu e-mail.`
      );
      setReqName('');
      setReqEmail('');
      setStep('invite-gate');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const codeToUse = (validatedCode ?? inviteCode).trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();
    const cleanUser = username.trim() || cleanEmail.split('@')[0] || 'Feiticeiro';

    if (cleanUser.length < 3) {
      setError('Escolha um apelido com pelo menos 3 caracteres.');
      return;
    }
    if (!cleanEmail.includes('@')) {
      setError('Informe um e-mail válido.');
      return;
    }
    if (cleanPass.length < 6) {
      setError('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      const isMaster = ADMIN_MASTER_CODES.includes(codeToUse);
      if (!isMaster) {
        const inviteRes = await redeemInviteCode(codeToUse, cleanUser, cleanEmail);
        if (!inviteRes.ok) {
          setError(inviteRes.error);
          setStep('invite-gate');
          return;
        }
      }

      if (!isSupabaseConfigured || !supabase) {
        const fallbackProfile: PlayerProfile = {
          id: `local-${cleanEmail}`,
          username: cleanUser,
          role: isMaster ? 'admin' : 'player',
          selectedTeamIds: [],
          selectedDeckCardIds: [],
          victories: 0,
          defeats: 0,
        };
        const synced = await syncPlayerProfile(fallbackProfile);
        onProfileReady(synced);
        return;
      }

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
        setInfo('Convite aceito e conta criada! Confirme o e-mail e entre.');
        setStep('login');
        return;
      }

      if (data.user) {
        const synced = await syncPlayerProfile({
          id: data.user.id,
          username: cleanUser,
          role: isMaster ? 'admin' : 'player',
          selectedTeamIds: [],
          selectedDeckCardIds: [],
          victories: 0,
          defeats: 0,
        });
        onProfileReady(synced);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();
    const fallbackUser = cleanEmail.split('@')[0] || 'Feiticeiro';

    if (!cleanEmail.includes('@') || cleanPass.length < 6) {
      setError('Preencha um e-mail válido e senha com no mínimo 6 caracteres.');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      const localBans = JSON.parse(
        localStorage.getItem('JJK_CARD_RPG_LOCAL_BANS') ?? '[]'
      ) as string[];
      if (localBans.some((name) => name.toLowerCase() === fallbackUser.toLowerCase())) {
        setError('Esta conta foi banida.');
        return;
      }
      const local = readLocalProfile();
      const profile: PlayerProfile = local ?? {
        id: `local-${cleanEmail}`,
        username: fallbackUser,
        role: loginRole,
        selectedTeamIds: [],
        selectedDeckCardIds: [],
        victories: 0,
        defeats: 0,
      };
      const synced = await syncPlayerProfile({ ...profile, role: loginRole });
      onProfileReady(synced);
      return;
    }

    setLoading(true);
    try {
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
        .select('id, username, role, banned, selected_team_ids, selected_deck_card_ids, victories, defeats')
        .eq('id', data.user.id)
        .maybeSingle();

      if (existing?.banned) {
        await supabase.auth.signOut();
        setError('Esta conta foi banida.');
        return;
      }

      const authenticatedRole: 'player' | 'admin' =
        existing?.role === 'admin' ? 'admin' : 'player';

      if (loginRole === 'admin' && authenticatedRole !== 'admin') {
        await supabase.auth.signOut();
        setError('Esta conta não possui permissão administrativa.');
        return;
      }

      const metaUsername =
        typeof data.user.user_metadata?.username === 'string'
          ? data.user.user_metadata.username
          : fallbackUser;

      const baseProfile: PlayerProfile = existing
        ? {
            id: String(existing.id),
            username: String(existing.username),
            role: authenticatedRole,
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
            role: authenticatedRole,
            selectedTeamIds: [],
            selectedDeckCardIds: [],
            victories: 0,
            defeats: 0,
          };

      const synced = await syncPlayerProfile(baseProfile);
      onProfileReady(synced);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="portal-card" style={{ maxWidth: 460, margin: '48px auto' }}>
      <header className="portal-header">
        <div>
          <span className="portal-eyebrow">ACESSO RESTRITO · BETA FECHADO</span>
          <h2>Bem-vindo ao Jujutsu Cards</h2>
          <p className="portal-muted">
            {step === 'invite-gate' &&
              'Cole o seu código de convite exclusivo abaixo ou solicite um convite pelo seu e-mail.'}
            {step === 'request-invite' &&
              'Informe seu nome e e-mail. Quando o anfitrião aprovar, você receberá o código por e-mail.'}
            {step === 'create-account' &&
              `Convite ${validatedCode} pronto! Crie seu apelido, e-mail e senha.`}
            {step === 'login' &&
              'Já validou seu convite antes? Entre com seu e-mail e senha.'}
          </p>
        </div>
      </header>

      {step === 'invite-gate' && (
        <form className="portal-form" onSubmit={handleCheckInviteGate}>
          <label>
            Cole o seu código de convite
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="Ex.: JJK-8A4F-9K2M"
              autoFocus
              required
            />
          </label>

          {error && <p className="portal-error">{error}</p>}
          {info && <p style={{ color: '#7ed957', margin: 0, fontSize: '0.9rem' }}>{info}</p>}

          <button type="submit" className="portal-btn portal-btn--primary">
            Continuar com Convite
          </button>

          <button
            type="button"
            className="portal-btn"
            onClick={() => {
              setStep('request-invite');
              setError(null);
              setInfo(null);
            }}
          >
            Solicitar convite (receber por e-mail)
          </button>

          <button
            type="button"
            className="portal-btn"
            onClick={() => {
              setStep('login');
              setError(null);
            }}
          >
            Já tenho conta cadastrada
          </button>
        </form>
      )}

      {step === 'request-invite' && (
        <form className="portal-form" onSubmit={handleRequestInvite}>
          <label>
            Seu Nome ou Apelido
            <input
              type="text"
              value={reqName}
              onChange={(e) => setReqName(e.target.value)}
              placeholder="Ex.: João / Megumi"
              required
            />
          </label>

          <label>
            Seu E-mail (onde vai receber o código)
            <input
              type="email"
              value={reqEmail}
              onChange={(e) => setReqEmail(e.target.value)}
              placeholder="seuemail@exemplo.com"
              required
            />
          </label>

          {error && <p className="portal-error">{error}</p>}

          <button type="submit" className="portal-btn portal-btn--primary" disabled={loading}>
            {loading ? 'Enviando pedido...' : 'Solicitar Código por E-mail'}
          </button>

          <button
            type="button"
            className="portal-btn"
            onClick={() => {
              setStep('invite-gate');
              setError(null);
            }}
          >
            Já recebi meu código
          </button>
        </form>
      )}

      {step === 'create-account' && (
        <form className="portal-form" onSubmit={handleCreateAccount}>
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

          <button type="submit" className="portal-btn portal-btn--primary" disabled={loading}>
            {loading ? 'Validando convite...' : 'Resgatar Convite e Entrar'}
          </button>

          <button
            type="button"
            className="portal-btn"
            onClick={() => {
              setStep('invite-gate');
              setError(null);
            }}
          >
            Trocar código de convite
          </button>
        </form>
      )}

      {step === 'login' && (
        <form className="portal-form" onSubmit={handleLogin}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className={`portal-btn ${loginRole === 'player' ? 'portal-btn--primary' : ''}`}
              onClick={() => {
                setLoginRole('player');
                setEmail('jogador@jjkcards.com');
                setPassword('jogador123');
                setError(null);
              }}
            >
              Jogador
            </button>
            <button
              type="button"
              className={`portal-btn ${loginRole === 'admin' ? 'portal-btn--primary' : ''}`}
              onClick={() => {
                setLoginRole('admin');
                setEmail('admin@jjkcards.com');
                setPassword('admin123');
                setError(null);
              }}
            >
              ADM
            </button>
          </div>

          <label>
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={loginRole === 'admin' ? 'admin@jjkcards.com' : 'jogador@jjkcards.com'}
              required
            />
          </label>

          <label>
            Senha
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={loginRole === 'admin' ? 'admin123' : 'jogador123'}
              required
            />
          </label>

          {error && <p className="portal-error">{error}</p>}
          {info && <p style={{ color: '#7ed957', margin: 0, fontSize: '0.9rem' }}>{info}</p>}

          <button type="submit" className="portal-btn portal-btn--primary" disabled={loading}>
            {loading ? 'Entrando...' : 'Entrar no Jujutsu Cards'}
          </button>

          <button
            type="button"
            className="portal-btn"
            onClick={() => {
              setStep('invite-gate');
              setError(null);
            }}
          >
            Voltar e colar código de convite
          </button>
        </form>
      )}
    </section>
  );
};
