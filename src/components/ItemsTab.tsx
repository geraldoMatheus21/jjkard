import React from 'react';
import { ITEM_CARDS, type ItemCard, type SorcererGradeLevel } from '../data/itemCards';

const GRADE_COLOR: Record<SorcererGradeLevel, string> = {
  'Grau 4': '#94a3b8',
  'Grau 3': '#22c55e',
  'Semi-Grau 2': '#38bdf8',
  'Grau 2': '#60a5fa',
  'Grau 1': '#c084fc',
  'Grau Especial': '#f59e0b',
};

export const DeckItemCircle: React.FC<{ item: ItemCard; onClick?: () => void }> = ({
  item,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    title={`${item.name} ? ${item.gradeLevel} ? +${item.bonusDamage}`}
    style={{
      width: 68,
      height: 68,
      borderRadius: '50%',
      border: `2px solid ${GRADE_COLOR[item.gradeLevel]}`,
      background: 'rgba(15, 23, 42, 0.94)',
      color: '#f8fafc',
      display: 'inline-flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      padding: 4,
      cursor: onClick ? 'pointer' : 'default',
      lineHeight: 1.05,
      flexShrink: 0,
    }}
  >
    <span
      style={{
        fontSize: '0.68rem',
        fontWeight: 700,
        maxWidth: 56,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {item.name}
    </span>
    <span style={{ fontSize: '0.62rem', color: GRADE_COLOR[item.gradeLevel] }}>
      {item.gradeLevel}
    </span>
    <span style={{ fontSize: '0.65rem', fontWeight: 600 }}>+{item.bonusDamage}</span>
  </button>
);

interface ItemsTabProps {
  items?: ItemCard[];
  onEquipItem?: (itemId: string) => void;
}

export const ItemsTab: React.FC<ItemsTabProps> = ({ items = ITEM_CARDS, onEquipItem }) => {
  const list = items.length > 0 ? items : ITEM_CARDS;

  return (
    <section className="jjk-items-tab" style={{ padding: 16 }}>
      <h2 style={{ marginTop: 0 }}>Itens e Ferramentas ({list.length})</h2>
      <div
        className="jjk-collection-grid"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 18,
          alignItems: 'center',
        }}
      >
        {list.map((item) => (
          <article
            key={item.id}
            title={item.description}
            style={{
              width: 170,
              height: 170,
              borderRadius: '50%',
              border: `2px solid ${GRADE_COLOR[item.gradeLevel]}`,
              background: 'rgba(20, 22, 30, 0.94)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: 16,
              gap: 4,
              boxSizing: 'border-box',
            }}
          >
            <strong style={{ fontSize: '0.9rem' }}>{item.name}</strong>
            <span style={{ fontSize: '0.76rem', color: GRADE_COLOR[item.gradeLevel] }}>
              {item.gradeLevel}
            </span>
            <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>
              +{item.bonusDamage} Dano
            </span>
            {onEquipItem && (
              <button
                type="button"
                className="app-nav-btn"
                style={{ marginTop: 4, borderRadius: 9999, padding: '2px 10px', fontSize: '0.72rem' }}
                onClick={() => onEquipItem(item.id)}
              >
                Equipar
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
};

export default ItemsTab;
