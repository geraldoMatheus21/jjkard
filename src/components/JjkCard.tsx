import React from 'react';
import './JjkCard.css';

export interface JjkCardProps {
  title: string;
  categoryLabel: string;
  mainBadgeValue: string | number;
  subBadgeTop: string | number;
  subBadgeBottom: string | number;
  pipsCount?: number;
  description: string;
  footerCode: string;
  accentColor?: string;
  imageUrl?: string;
  artInitials: string;
  artSubtitle?: string;
  selected?: boolean;
  disabled?: boolean;
  inZone?: boolean;
  onClick?: () => void;
}

export const JjkCard: React.FC<JjkCardProps> = ({
  title,
  categoryLabel,
  mainBadgeValue,
  subBadgeTop,
  subBadgeBottom,
  pipsCount = 3,
  description,
  footerCode,
  accentColor = '#7ed957',
  imageUrl,
  artInitials,
  artSubtitle,
  selected = false,
  disabled = false,
  inZone = false,
  onClick,
}) => {
  return (
    <article
      className={`jjk-tcg-card ${selected ? 'is-selected' : ''} ${disabled ? 'is-disabled' : ''} ${inZone ? 'is-kokusen-zone' : ''}`}
      style={{ '--card-accent': accentColor } as React.CSSProperties}
      onClick={disabled ? undefined : onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick && !disabled ? 0 : undefined}
    >
      <div className="jjk-tcg-art">
        {imageUrl ? (
          <img className="jjk-tcg-art-img" src={imageUrl} alt={title} loading="lazy" />
        ) : (
          <div className="jjk-tcg-art-emblem">{artInitials}</div>
        )}
        {artSubtitle && <span className="jjk-tcg-art-tag">{artSubtitle}</span>}
      </div>

      <div className="jjk-tcg-divider" />

      <div className="jjk-tcg-body">
        <div className="jjk-tcg-rail">
          <div className="jjk-tcg-orb-main" title="Custo / Valor Principal">
            {mainBadgeValue}
          </div>
          <div className="jjk-tcg-orb-sub" title="Atributo Superior">
            {subBadgeTop}
          </div>
          <div className="jjk-tcg-orb-sub" title="Atributo Inferior">
            {subBadgeBottom}
          </div>
        </div>

        <div className="jjk-tcg-info">
          <h4 className="jjk-tcg-title">{title}</h4>
          <div className="jjk-tcg-meta">
            <span className="jjk-tcg-pips">
              {Array.from({ length: pipsCount }).map((_, idx) => (
                <span key={idx}>♥</span>
              ))}
            </span>
            <span className="jjk-tcg-sep">|</span>
            <span className="jjk-tcg-category">{categoryLabel}</span>
          </div>
          <p className="jjk-tcg-desc">{description}</p>
          <footer className="jjk-tcg-footer">{footerCode}</footer>
        </div>
      </div>
    </article>
  );
};

export default JjkCard;
