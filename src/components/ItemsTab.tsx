import React from 'react';
import { ITEM_CARDS, type ItemCard } from '../data/itemCards';

interface ItemsTabProps {
  items?: ItemCard[];
  onEquipItem?: (itemId: string, ownerId: string) => void;
}

export const ItemsTab: React.FC<ItemsTabProps> = ({ items = ITEM_CARDS, onEquipItem }) => {
  return (
    <section className="jjk-items-tab">
      <div className="jjk-collection-grid">
        {items.map((item) => (
          <article key={item.id} className="jjk-collectible-card">
            <div className="jjk-tcg-frame" style={{ position: 'relative', transform: 'none' }}>
              <header style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{item.name}</strong>
                <span>{item.gradeLevel}</span>
              </header>
              <p style={{ margin: '8px 0', fontSize: '0.9rem' }}>
                Dano adicional: <strong>+{item.bonusDamage}</strong>
              </p>
              <p style={{ margin: '0 0 8px', fontSize: '0.82rem', opacity: 0.85 }}>
                Deck: {item.ownerName}
              </p>
              <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.78 }}>{item.description}</p>
              {onEquipItem && (
                <button
                  type="button"
                  className="app-nav-btn"
                  style={{ marginTop: 10 }}
                  onClick={() => onEquipItem(item.id, item.ownerId)}
                >
                  Equipar no deck
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
