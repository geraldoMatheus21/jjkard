import { useMemo, useState } from 'react';
import { INITIAL_ROSTER } from '../data/roster';
import type { Affiliation, CharacterCard } from '../types/jjk';
import '../styles/RosterPage.css';

interface RosterPageProps {
  selectedIds: string[];
  maxSlots: number;
  onToggleCharacter: (id: string) => void;
  onProceedToArena: () => void;
}

const FILTERS: Array<'ALL' | Affiliation> = [
  'ALL',
  'Tokyo',
  'Kyoto',
  'Maldicao',
  'Feto Amaldicoado',
];

export function RosterPage({
  selectedIds,
  maxSlots,
  onToggleCharacter,
  onProceedToArena,
}: RosterPageProps) {
  const [filter, setFilter] = useState<'ALL' | Affiliation>('ALL');

  const characters = useMemo<CharacterCard[]>(() => {
    if (filter === 'ALL') return INITIAL_ROSTER;
    return INITIAL_ROSTER.filter((c) => c.affiliation === filter);
  }, [filter]);

  return (
    <section className="roster-page">
      <div className="roster-header">
        <div>
          <h2>Elenco &amp; Montagem ({selectedIds.length}/{maxSlots})</h2>
          <p className="roster-card__meta">
            Filtre pela 1ª Temporada e trave os combatentes antes de abrir a cortina.
          </p>
        </div>
        <button
          type="button"
          className="roster-filter-btn roster-filter-btn--active"
          disabled={selectedIds.length === 0}
          onClick={onProceedToArena}
        >
          Ir para Arena
        </button>
      </div>

      <div className="roster-filters">
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            className={`roster-filter-btn ${filter === item ? 'roster-filter-btn--active' : ''}`}
            onClick={() => setFilter(item)}
          >
            {item === 'ALL' ? 'Todos' : item}
          </button>
        ))}
      </div>

      <div className="roster-grid">
        {characters.map((char) => {
          const isSelected = selectedIds.includes(char.id);
          const atLimit = !isSelected && selectedIds.length >= maxSlots;
          return (
            <article key={char.id} className="roster-card">
              <strong>{char.name}</strong>
              <div className="roster-card__meta">
                Grau {char.grade} · {char.affiliation}
              </div>
              <div className="roster-card__meta">
                HP {char.maxHp} · CE {char.maxCe} · ATQ {char.attack}
              </div>
              <button
                type="button"
                className="roster-card__action"
                disabled={atLimit}
                onClick={() => onToggleCharacter(char.id)}
              >
                {isSelected ? 'Remover da equipe' : atLimit ? 'Limite atingido' : 'Selecionar'}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
