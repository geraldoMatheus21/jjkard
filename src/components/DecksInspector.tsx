import React, { useMemo, useState } from 'react';
import type { CharacterCard } from '../types/jjk';
import { buildAllRosterDeckBundles } from '../engine/deckBuilder';
import { buildCharacterDeckSheet } from '../engine/deckCooldown';
import { JjkCard } from './JjkCard';
import './DecksInspector.css';

interface DecksInspectorProps {
  roster: CharacterCard[];
}

export const DecksInspector: React.FC<DecksInspectorProps> = ({ roster }) => {
  const bundles = useMemo(() => buildAllRosterDeckBundles(roster), [roster]);
  const [selectedDeckId, setSelectedDeckId] = useState<string>(() => bundles[0]?.deckId ?? '');
  const [previewSide, setPreviewSide] = useState<'player' | 'enemy'>('player');

  const activeBundle = bundles.find((b) => b.deckId === selectedDeckId) ?? bundles[0];
  const activeSheet = useMemo(() => {
    if (!activeBundle) return null;
    return buildCharacterDeckSheet(activeBundle.owner, previewSide, {});
  }, [activeBundle, previewSide]);

  const teamColor = previewSide === 'player' ? '#3b82f6' : '#ef4444';
  const teamLabel = previewSide === 'player' ? 'Time Azul (Aliado)' : 'Time Vermelho (Inimigo)';

  return (
    <section className="decks-inspector-root">
      <header className="decks-inspector-header">
        <div>
          <h2>Catálogo de Decks ({bundles.length})</h2>
          <p>Detalhamento completo de técnicas, cooldown base, equipamentos e cores de time.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`portal-btn ${previewSide === 'player' ? 'portal-btn--primary' : ''}`}
            style={{ borderColor: '#3b82f6', color: '#93c5fd' }}
            onClick={() => setPreviewSide('player')}
          >
            Azul (Aliado)
          </button>
          <button
            type="button"
            className={`portal-btn ${previewSide === 'enemy' ? 'portal-btn--primary' : ''}`}
            style={{ borderColor: '#ef4444', color: '#fca5a5' }}
            onClick={() => setPreviewSide('enemy')}
          >
            Vermelho (Inimigo)
          </button>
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
                style={{ borderLeft: `4px solid ${teamColor}` }}
                onClick={() => setSelectedDeckId(bundle.deckId)}
              >
                <div className="deck-list-top">
                  <strong style={{ color: teamColor }}>{bundle.owner.name}</strong>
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

        {activeBundle && activeSheet && (
          <div className="deck-detail-panel">
            <div className="deck-summary-card" style={{ borderColor: teamColor }}>
              <h3 style={{ color: teamColor }}>
                {activeBundle.owner.name} — {teamLabel}
              </h3>
              <div className="deck-attrs-grid">
                <div><strong>HP:</strong> {activeBundle.attributeSummary.hp}</div>
                <div><strong>EA Máx:</strong> {activeBundle.attributeSummary.maxCe}</div>
                <div><strong>Ataque:</strong> {activeBundle.attributeSummary.attack}</div>
                <div><strong>Defesa:</strong> {activeBundle.attributeSummary.defense}</div>
                <div><strong>Controle:</strong> {activeBundle.attributeSummary.control}</div>
                <div><strong>Def. Especial:</strong> {activeBundle.attributeSummary.specialDefense}</div>
                <div><strong>Dano Total:</strong> {activeBundle.totalDamage}</div>
                <div><strong>Custo EA Total:</strong> {activeBundle.totalCeCost}</div>
              </div>

              <div style={{ marginTop: 12 }}>
                <strong style={{ color: teamColor }}>
                  Técnicas ({activeSheet.techniques.length})
                </strong>
                <ul className="portal-about-list">
                  {activeSheet.techniques.map((tech) => (
                    <li key={tech.id} style={{ color: teamColor }}>
                      <strong>{tech.name}</strong> · Custo {tech.ceCost} EA · Dano {tech.damage} · CD {tech.cooldownMax}t
                      {tech.isKokusenEligible ? ' · Kokusen' : ''}
                    </li>
                  ))}
                </ul>
              </div>

              <div style={{ marginTop: 12 }}>
                <strong style={{ color: teamColor }}>
                  Equipamentos do Deck ({activeSheet.equipment.length})
                </strong>
                {activeSheet.equipment.length === 0 ? (
                  <p className="portal-muted">Sem equipamento fixo neste deck; recebe itens nas rodadas pares.</p>
                ) : (
                  <ul className="portal-about-list">
                    {activeSheet.equipment.map((eq) => (
                      <li key={eq.id} style={{ color: teamColor }}>
                        <strong>{eq.name}</strong> — {eq.description}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="deck-cards-showcase">
              <JjkCard
                title={activeBundle.owner.name}
                categoryLabel={previewSide === 'player' ? 'AZUL · FEITICEIRO' : 'VERMELHO · ALVO'}
                mainBadgeValue={
                  activeBundle.owner.usesCeMitigation
                    ? activeBundle.owner.maxCe
                    : activeBundle.owner.specialDefense
                }
                subBadgeTop={activeBundle.owner.attack}
                subBadgeBottom={activeBundle.owner.defense}
                imageUrl={activeBundle.owner.imageUrl}
                artInitials={activeBundle.owner.name.slice(0, 2).toUpperCase()}
                artSubtitle={`${teamLabel} · ${activeBundle.owner.affiliation}`}
                accentColor={teamColor}
                description={`HP ${activeBundle.owner.maxHp} · CTR ${activeBundle.owner.control}`}
                footerCode={`${previewSide === 'player' ? 'TEAM-BLUE' : 'TEAM-RED'} | ${activeBundle.owner.id.toUpperCase()}`}
              />

              {activeSheet.techniques.map((card) => (
                <JjkCard
                  key={card.id}
                  title={card.name}
                  categoryLabel={card.isKokusenEligible ? 'KOKUSEN' : 'TÉCNICA'}
                  mainBadgeValue={card.ceCost}
                  subBadgeTop={card.damage}
                  subBadgeBottom={card.cooldownMax}
                  imageUrl={card.imageUrl}
                  artInitials={card.name.slice(0, 2).toUpperCase()}
                  artSubtitle={card.ownerName}
                  accentColor={teamColor}
                  description={`${card.description} (CD: ${card.cooldownMax} turnos)`}
                  footerCode={`EA ${card.ceCost} | DMG ${card.damage} | CD ${card.cooldownMax}T`}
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
