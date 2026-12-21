import type { BattleMode, PlayerProfile } from '../types/jjk';
import '../styles/MatchHistoryPage.css';

export interface MatchLogEntry {
  id: string;
  mode: BattleMode;
  result: 'WIN' | 'LOSS';
  timestamp: string;
}

interface MatchHistoryPageProps {
  profile: PlayerProfile | null;
  entries: MatchLogEntry[];
  onClearHistory: () => void;
}

export function MatchHistoryPage({
  profile,
  entries,
  onClearHistory,
}: MatchHistoryPageProps) {
  const wins = profile?.victories ?? entries.filter((e) => e.result === 'WIN').length;
  const losses = profile?.defeats ?? entries.filter((e) => e.result === 'LOSS').length;

  return (
    <section className="history-page">
      <h2>Histórico de Combates</h2>
      <div className="history-summary">
        <div className="history-stat">Jogador: <strong>{profile?.username ?? 'Convidado'}</strong></div>
        <div className="history-stat">Vitórias: <strong>{wins}</strong></div>
        <div className="history-stat">Derrotas: <strong>{losses}</strong></div>
      </div>

      {entries.length === 0 ? (
        <p>Nenhuma luta registrada ainda. Encerre uma partida na Arena para gravar aqui.</p>
      ) : (
        <ul className="history-list">
          {entries.map((entry) => (
            <li key={entry.id} className="history-item">
              <span>{entry.mode} — {entry.result === 'WIN' ? 'Vitória' : 'Derrota'}</span>
              <span>{entry.timestamp}</span>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="history-reset-btn" onClick={onClearHistory}>
        Limpar histórico local
      </button>
    </section>
  );
}

