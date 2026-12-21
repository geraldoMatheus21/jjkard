import React, { useMemo, useState } from 'react';
import type { CharacterCard } from '../types/jjk';
import { buildAllRosterDeckBundles } from '../engine/deckBuilder';
import { JjkCard } from './JjkCard';
import './DecksInspector.css';

interface DecksInspectorProps {
  roster: CharacterCard[];
}

export const DecksInspector: React.FC<DecksInspectorProps> = ({ roster }) => {
  const bundles = useMemo(() => buildAllRosterDeckBundles(roster), [roster]);
  const [selectedDeckId, setSelectedDeckId] = useState<string>(() => bundles[0]?.deckId ?? '');

  const activeBundle = bundles.find((b) => b.deckId === selectedDeckId) ?? bundles[0];

  return (
    <section className="decks-inspector-root">
      <header className="decks-inspector-header">
        <div>
          <h2>Catálogo de Decks ({bundles.length})</h2>
          <p>Confira todos os decks cadastrados, os atributos base de cada um e as cartas de golpe.</p>
        </div>
      </header>

      <div className="decks-inspector-grid">
        <aside className="decks-list-panel">
          {bundles.map((bundle) => {
            const attrs = bundle.attributeSummary;
            const isActive = activeBundle?.deckId === bundle.deckId;
            return (
              <button
                key={bundle.deckId}
                type="button"
                className={`deck-list-item ${isActive ? 'is-active' : ''}`}
                onClick={() => setSelectedDeckId(bundle.deckId)}
              >
                <div className="deck-list-top">
                  <strong>{bundle.owner.name}</strong>
                  <span>Grau {bundle.owner.grade}</span>
                </div>
                <div className="deck-attrs-line">
                  <span>HP {attrs.hp}</span>
                  <span>EA {attrs.maxCe}</span>
                  <span>ATQ {attrs.attack}</span>
                  <span>DEF {attrs.defense}</span>
                  <span>CTR {attrs.control}</span>
                  <span>DEF.ESP {attrs.specialDefense}</span>
                </div>
              </button>
            );
          })}
        </aside>

        {activeBundle && (
          <div className="deck-detail-panel">
            <div className="deck-summary-card">
              <h3>{activeBundle.owner.name} — Resumo do Deck</h3>
              <div className="deck-attrs-grid">
                <div><strong>HP:</strong> {activeBundle.attributeSummary.hp}</div>
                <div><strong>EA Máx:</strong> {activeBundle.attributeSummary.maxCe}</div>
                <div><strong>Ataque:</strong> {activeBundle.attributeSummary.attack}</div>
                <div><strong>Defesa:</strong> {activeBundle.attributeSummary.defense}</div>
                <div><strong>Controle:</strong> {activeBundle.attributeSummary.control}</div>
                <div><strong>Def. Especial:</strong> {activeBundle.attributeSummary.specialDefense}</div>
                <div><strong>Dano Total Cartas:</strong> {activeBundle.totalDamage}</div>
                <div><strong>Custo EA Total:</strong> {activeBundle.totalCeCost}</div>
              </div>
            </div>

            <div className="deck-cards-showcase">
              <JjkCard
                title={activeBundle.owner.name}
                categoryLabel="FEITICEIRO"
                mainBadgeValue={activeBundle.owner.usesCeMitigation ? activeBundle.owner.maxCe : activeBundle.owner.specialDefense}
                subBadgeTop={activeBundle.owner.attack}
                subBadgeBottom={activeBundle.owner.defense}
                imageUrl={activeBundle.owner.imageUrl}
                artInitials={activeBundle.owner.name.slice(0, 2).toUpperCase()}
                artSubtitle={activeBundle.owner.affiliation}
                accentColor="#7ed957"
                description={`HP ${activeBundle.owner.maxHp} · CTR ${activeBundle.owner.control} · ${
                  activeBundle.owner.usesCeMitigation ? 'Mitigação por EA' : 'Defesa Especial (Sem EA)'
                }`}
                footerCode={`JJK-DECK | ${activeBundle.owner.id.toUpperCase()}`}
              />

              {activeBundle.cards.map((card) => (
                <JjkCard
                  key={card.id}
                  title={card.name}
                  categoryLabel={card.isKokusenEligible ? 'KOKUSEN' : 'TÉCNICA'}
                  mainBadgeValue={card.ceCost}
                  subBadgeTop={card.damage}
                  subBadgeBottom={card.heal ?? 0}
                  imageUrl={card.imageUrl}
                  artInitials={card.name.slice(0, 2).toUpperCase()}
                  artSubtitle={card.ownerName}
                  accentColor={card.accentColor}
                  description={card.description}
                  footerCode={`CUSTO ${card.ceCost} EA | DANO ${card.damage}`}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default DecksInspector;
