import { DeckItemCircle } from './ItemsTab';
import { getItemsForOwner } from '../data/itemCards';
import React, { useMemo, useState } from 'react';
import type { CharacterCard } from '../types/jjk';
import { buildAllRosterDeckBundles } from '../engine/deckBuilder';
import { computeBaseCooldown } from '../engine/deckCooldown';
import { ensureUniversalCombatLoadout } from '../engine/battleRules';
import { JjkCard } from './JjkCard';
import './DecksInspector.css';

interface DecksInspectorProps {
  roster: CharacterCard[];
}

export const DecksInspector: React.FC<DecksInspectorProps> = ({ roster }) => {
  const normalizedRoster = useMemo(
    () => roster.map((character) => ensureUniversalCombatLoadout(character)),
    [roster]
  );
  const bundles = useMemo(() => buildAllRosterDeckBundles(normalizedRoster), [normalizedRoster]);
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterCard | null>(null);
  const [previewSide, setPreviewSide] = useState<'player' | 'enemy'>('player');
  const [skillSubTab, setSkillSubTab] = useState<'skills' | 'items'>('skills');

  const teamColor = previewSide === 'player' ? '#3b82f6' : '#ef4444';

  const selectedCharacterItems = selectedCharacter
    ? getItemsForOwner(selectedCharacter.id)
    : [];

  return (
    <section className="decks-inspector-root">
      <style>{"\n.deck-tazo-coin {\n  width: 112px;\n  height: 112px;\n  border-radius: 999px;\n  overflow: hidden;\n  border: 2px solid rgba(239, 68, 68, 0.75);\n  background: radial-gradient(circle at 30% 30%, #27272a, #09090b);\n  display: grid;\n  place-items: center;\n  cursor: pointer;\n  transition: transform 180ms ease, box-shadow 180ms ease;\n}\n.deck-tazo-coin:hover {\n  transform: scale(1.05);\n  box-shadow: 0 0 16px rgba(239, 68, 68, 0.45);\n}\n.deck-tazo-coin img {\n  width: 100%;\n  height: 100%;\n  object-fit: cover;\n}\n"}</style>

      <header className="decks-inspector-header">
        <div>
          <h2>Decks dos Personagens ({bundles.length})</h2>
          <p>Clique em um personagem para ver seus status base e todas as cartas de habilidade.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`portal-btn ${previewSide === 'player' ? 'portal-btn--primary' : ''}`}
            style={{ borderColor: '#3b82f6', color: '#93c5fd' }}
            onClick={() => setPreviewSide('player')}
          >
            Azul
          </button>
          <button
            type="button"
            className={`portal-btn ${previewSide === 'enemy' ? 'portal-btn--primary' : ''}`}
            style={{ borderColor: '#ef4444', color: '#fca5a5' }}
            onClick={() => setPreviewSide('enemy')}
          >
            Vermelho
          </button>
        </div>
      </header>

      <div className="decks-character-grid">
        {bundles.map((bundle) => {
          const character = bundle.owner;
          return (
            <button
              type="button"
              key={bundle.deckId}
              className="arena-slot-card decks-character-card"
              style={{ borderColor: teamColor }}
              onClick={() => {
                setSelectedCharacter(character);
                setSkillSubTab('skills');
              }}
            >
              <div className="arena-slot-header">
                <span>{character.affiliation}</span>
                <span className="arena-tag-badge">Grau {character.grade}</span>
              </div>
              <strong style={{ color: teamColor }}>{character.name}</strong>
              <p className="arena-slot-stats">
                HP {character.currentHp}/{character.maxHp} · EA {character.currentCe}/{character.maxCe}
              </p>
              <p className="arena-slot-stats">Clique para ver deck ({character.skills.length} habilidades)</p>
              {(character.equippedItems?.length ?? 0) > 0 && (
                <div className="arena-slot-badges">
                  <span className="arena-tag-badge">Itens: {character.equippedItems?.length ?? 0}</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {selectedCharacter && (
        <div
          className="decks-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedCharacter(null);
          }}
        >
          <section
            className="decks-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="decks-modal-title"
            style={{ borderColor: teamColor }}
          >
            <div className="decks-modal-header">
              <div>
                <span className="portal-eyebrow">STATUS BASE</span>
                <h2 id="decks-modal-title" style={{ color: teamColor, margin: '4px 0 0' }}>
                  {selectedCharacter.name}
                </h2>
              </div>
              <button type="button" className="portal-btn" onClick={() => setSelectedCharacter(null)}>
                Fechar
              </button>
            </div>

            <div className="decks-status-grid">
              <div><strong>HP</strong><span>{selectedCharacter.maxHp}</span></div>
              <div><strong>EA máximo</strong><span>{selectedCharacter.maxCe}</span></div>
              <div><strong>Ataque</strong><span>{selectedCharacter.attack}</span></div>
              <div><strong>Defesa</strong><span>{selectedCharacter.defense}</span></div>
              <div><strong>Controle</strong><span>{selectedCharacter.control}</span></div>
              <div><strong>Defesa especial</strong><span>{selectedCharacter.specialDefense}</span></div>
              <div><strong>Grau</strong><span>{selectedCharacter.grade}</span></div>
              <div><strong>Afiliacao</strong><span>{selectedCharacter.affiliation}</span></div>
            </div>

            <h3>Habilidades ({selectedCharacter.skills.length})</h3>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <button
                type="button"
                className={`app-nav-btn ${skillSubTab === 'skills' ? 'is-active' : ''}`}
                onClick={() => setSkillSubTab('skills')}
              >
                Habilidades
              </button>
              <button
                type="button"
                className={`app-nav-btn ${skillSubTab === 'items' ? 'is-active' : ''}`}
                onClick={() => setSkillSubTab('items')}
              >
                Itens ({selectedCharacterItems.length})
              </button>
            </div>

            {skillSubTab === 'items' ? (
              <div className="deck-items-strip" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                {selectedCharacterItems.length > 0 ? (
                  selectedCharacterItems.map((item) => (
                    <DeckItemCircle key={item.id} item={item} />
                  ))
                ) : (
                  <p className="arena-slot-stats">Nenhum item fixo neste deck.</p>
                )}
              </div>
            ) : (
              <div className="decks-skills-grid">
                {selectedCharacter.skills.map((skill) => (
                  <JjkCard
                    key={skill.id}
                    title={skill.name}
                    categoryLabel={skill.isKokusenEligible ? 'KOKUSEN' : 'HABILIDADE'}
                    mainBadgeValue={skill.ceCost}
                    subBadgeTop={skill.damage}
                    subBadgeBottom={computeBaseCooldown({
                      id: skill.id,
                      ownerId: selectedCharacter.id,
                      ownerName: selectedCharacter.name,
                      name: skill.name,
                      kind: 'technique',
                      ceCost: skill.ceCost,
                      damage: skill.damage,
                      heal: skill.heal,
                      isKokusenEligible: skill.isKokusenEligible,
                      accentColor: teamColor,
                      description: skill.description,
                    })}
                    pipsCount={skill.isKokusenEligible ? 5 : 3}
                    imageUrl={skill.imageUrl ?? skill.cardImageUrl ?? selectedCharacter.imageUrl ?? selectedCharacter.avatarUrl}
                    artInitials={skill.name.slice(0, 2).toUpperCase()}
                    artSubtitle={selectedCharacter.name}
                    accentColor={teamColor}
                    description={skill.description}
                    footerCode={`EA ${skill.ceCost} | DMG ${skill.damage}${skill.heal ? ` | HEAL ${skill.heal}` : ''}`}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
};

export default DecksInspector;