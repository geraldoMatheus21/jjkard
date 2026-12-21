import React, { useState } from 'react';
import type { CharacterCard } from '../types/jjk';
import './TazosSheet.css';

interface TazosSheetProps {
  roster: CharacterCard[];
}

function formatTazoLabel(card: CharacterCard): string {
  if (/yuji|itadori/i.test(`${card.id} ${card.name}`)) {
    return 'Yuji morte ao feto amaldi?oado';
  }
  return card.name;
}

export const TazosSheet: React.FC<TazosSheetProps> = ({ roster }) => {
  const [side, setSide] = useState<'front' | 'back'>('front');

  return (
    <section className="tazos-sheet">
      <div className="tazos-toolbar">
        <strong>Folha de Tasos ? Jogo do Abate</strong>
        <button type="button" onClick={() => setSide('front')}>
          Frente (Personagem)
        </button>
        <button type="button" onClick={() => setSide('back')}>
          Verso (Regra / Abate)
        </button>
        <button type="button" onClick={() => window.print()}>
          Imprimir / Salvar PDF
        </button>
      </div>

      <div className="tazos-grid">
        {roster.map((card) => {
          const isMaki = /maki/i.test(`${card.id} ${card.name}`);
          const isYuji = /yuji|itadori/i.test(`${card.id} ${card.name}`);
          const label = formatTazoLabel(card);

          return (
            <div key={card.id} className="tazo-disc">
              {side === 'front' ? (
                <>
                  <div className="tazo-title">{label}</div>
                  <div className="tazo-stats">Deck: {card.id}</div>
                  <div className="tazo-stats">
                    ATK {isMaki ? Math.max(card.attack, 38) : isYuji ? Math.max(card.attack, 34) : card.attack}
                    {' ? '}
                    EA {isMaki ? 0 : isYuji ? Math.max(card.maxCe, 60) : card.maxCe}
                  </div>
                </>
              ) : (
                <>
                  <div className="tazo-title">JOGO DO ABATE</div>
                  <div className="tazo-stats">
                    {isMaki
                      ? 'Sem EA ? Tosama 2 hex'
                      : isYuji
                        ? '3 Dedos ? Kokusen Alto'
                        : 'Artes Marciais ? Hex'}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
