import React, { useState } from 'react';
import type { BattleMode, PlayerProfile } from '../types/jjk';
import type { GameRoom } from '../engine/roomStore';
import './PortalScreens.css';

interface HomeScreenProps {
  profile: PlayerProfile;
  activeRoom: GameRoom | null;
  roomsCount: number;
  onGoCreateRoom: () => void;
  onGoJoinRoom: () => void;
  onGoDecks: () => void;
  onGoAbout: () => void;
  onOpenLobby: () => void;
  onLogout: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  activeRoom,
  roomsCount,
  onGoCreateRoom,
  onGoJoinRoom,
  onGoDecks,
  onGoAbout,
  onOpenLobby,
  onLogout,
}) => (
  <section className="portal-card">
    <header className="portal-header">
      <div>
        <span className="portal-eyebrow">JJK CARD RPG · PORTAL</span>
        <h2>Bem-vindo, {profile.username}</h2>
        <p className="portal-muted">
          Cartel: {profile.victories}V / {profile.defeats}D · Salas ativas: {roomsCount}
        </p>
      </div>
      <button type="button" className="portal-btn portal-btn--danger" onClick={onLogout}>
        Logout
      </button>
    </header>

    {activeRoom && (
      <div className="portal-active-room">
        <div>
          <strong>Sala conectada: {activeRoom.name}</strong>
          <p className="portal-muted">Modo {activeRoom.mode} · Host: {activeRoom.ownerUsername}</p>
        </div>
        <button type="button" className="portal-btn portal-btn--primary" onClick={onOpenLobby}>
          Ir para o Lobby
        </button>
      </div>
    )}

    <div className="portal-grid">
      <button type="button" className="portal-tile" onClick={onGoCreateRoom}>
        <strong>Criar Sala</strong>
        <span>Defina modo (1v1, 2v2, 5v5) e senha de acesso.</span>
      </button>
      <button type="button" className="portal-tile" onClick={onGoJoinRoom}>
        <strong>Entrar em Sala</strong>
        <span>Selecione uma sala existente e informe a senha.</span>
      </button>
      <button type="button" className="portal-tile" onClick={onGoDecks}>
        <strong>Ver Decks</strong>
        <span>Inspecione atributos, cartas de golpe e slots de imagem.</span>
      </button>
      <button type="button" className="portal-tile" onClick={onGoAbout}>
        <strong>Sobre o Jogo</strong>
        <span>Regras de decks aleatórios, pactos a cada 2 turnos e EA.</span>
      </button>
    </div>
  </section>
);

interface CreateRoomScreenProps {
  onCreateRoom: (input: { name: string; mode: BattleMode; password: string }) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onBackHome: () => void;
}

export const CreateRoomScreen: React.FC<CreateRoomScreenProps> = ({ onCreateRoom, onBackHome }) => {
  const [name, setName] = useState('');
  const [mode, setMode] = useState<BattleMode>('5v5');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onCreateRoom({ name, mode, password });
    if (!res.ok) {
      setError(res.error ?? 'Não foi possível criar a sala.');
      return;
    }
    setError(null);
  };

  return (
    <section className="portal-card">
      <header className="portal-header">
        <div>
          <h2>Criar Sala Protegida</h2>
          <p className="portal-muted">Cada sala exige senha para entrada.</p>
        </div>
        <button type="button" className="portal-btn" onClick={onBackHome}>
          Voltar
        </button>
      </header>

      <form className="portal-form" onSubmit={handleSubmit}>
        <label>
          Nome da Sala
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Colônia 01 - Shibuya"
            required
          />
        </label>

        <label>
          Modo de Batalha
          <select value={mode} onChange={(e) => setMode(e.target.value as BattleMode)}>
            <option value="1v1">1v1</option>
            <option value="2v2">2v2</option>
            <option value="5v5">5v5 (Gradual)</option>
          </select>
        </label>

        <label>
          Senha da Sala
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo de 4 caracteres"
            required
          />
        </label>

        {error && <p className="portal-error">{error}</p>}

        <button type="submit" className="portal-btn portal-btn--primary">
          Criar e Abrir Lobby
        </button>
      </form>
    </section>
  );
};

interface JoinRoomScreenProps {
  rooms: GameRoom[];
  onJoinRoom: (roomId: string, password: string) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onBackHome: () => void;
}

export const JoinRoomScreen: React.FC<JoinRoomScreenProps> = ({ rooms, onJoinRoom, onBackHome }) => {
  const [selectedRoomId, setSelectedRoomId] = useState<string>(() => rooms[0]?.id ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId) {
      setError('Selecione uma sala disponível.');
      return;
    }
    const res = await onJoinRoom(selectedRoomId, password);
    if (!res.ok) {
      setError(res.error ?? 'Senha inválida.');
      return;
    }
    setError(null);
  };

  return (
    <section className="portal-card">
      <header className="portal-header">
        <div>
          <h2>Entrar em Sala</h2>
          <p className="portal-muted">Escolha a sala e digite a senha cadastrada pelo criador.</p>
        </div>
        <button type="button" className="portal-btn" onClick={onBackHome}>
          Voltar
        </button>
      </header>

      {rooms.length === 0 ? (
        <p className="portal-muted">Nenhuma sala criada ainda. Vá em Criar Sala para abrir a primeira.</p>
      ) : (
        <form className="portal-form" onSubmit={handleSubmit}>
          <div className="portal-room-list">
            {rooms.map((room) => (
              <button
                key={room.id}
                type="button"
                className={`portal-room-item ${selectedRoomId === room.id ? 'is-selected' : ''}`}
                onClick={() => setSelectedRoomId(room.id)}
              >
                <strong>{room.name}</strong>
                <span>{room.mode} · Host: {room.ownerUsername} · {room.players.length} jogador(es)</span>
              </button>
            ))}
          </div>

          <label>
            Senha da Sala
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Digite a senha da sala"
              required
            />
          </label>

          {error && <p className="portal-error">{error}</p>}

          <button type="submit" className="portal-btn portal-btn--primary">
            Validar Senha e Entrar
          </button>
        </form>
      )}
    </section>
  );
};

interface AboutScreenProps {
  onBackHome: () => void;
}

export const AboutScreen: React.FC<AboutScreenProps> = ({ onBackHome }) => (
  <section className="portal-card">
    <header className="portal-header">
      <div>
        <h2>Sobre o JJK Card RPG</h2>
        <p className="portal-muted">Deck builder tático com salas protegidas por senha e regras próprias.</p>
      </div>
      <button type="button" className="portal-btn" onClick={onBackHome}>
        Voltar
      </button>
    </header>

    <ul className="portal-about-list">
      <li><strong>Decks aleatórios:</strong> cada jogador recebe decks sorteados do elenco, e cada golpe/técnica é uma carta própria.</li>
      <li><strong>Ciclo de 2 rodadas:</strong> a cada 2 turnos surgem recompensas de item ou oferta de pacto.</li>
      <li><strong>Mitigação:</strong> personagens com EA usam mitigação por energia; sem EA (ex.: Maki) usam defesa especial.</li>
      <li><strong>Salas com senha:</strong> persistência local temporária em <code>localStorage</code> até plugarmos o banco de dados.</li>
    </ul>
  </section>
);
