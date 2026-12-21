import React, { useState } from 'react';
import { InviteGeneratorCard } from './InviteGeneratorCard';
import { BanManagement } from './BanManagement';

interface AdminSaasPanelProps {
  adminUsername: string;
  onLogout?: () => void;
}

type AdminSection = 'accounts' | 'invites' | 'bans';

export const AdminSaasPanel: React.FC<AdminSaasPanelProps> = ({ adminUsername, onLogout }) => {
  const [section, setSection] = useState<AdminSection>('accounts');

  return (
    <section className="portal-card" style={{ width: 'min(1100px, 100%)', margin: '24px auto' }}>
      <header className="portal-header">
        <div>
          <span className="portal-eyebrow">PAINEL SaaS · ADMINISTRADOR</span>
          <h2>Centro de administração</h2>
          <p className="portal-muted">Gerencie aprovações, convites e restrições de contas.</p>
        </div>
        {onLogout && (
          <button type="button" className="portal-btn" onClick={onLogout}>
            Sair
          </button>
        )}
      </header>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {([
          ['accounts', 'Aprovação de contas'],
          ['invites', 'Convites'],
          ['bans', 'Banimentos'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`portal-btn ${section === id ? 'portal-btn--primary' : ''}`}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {section === 'accounts' && (
        <InviteGeneratorCard creatorUsername={adminUsername} view="requests" />
      )}

      {section === 'invites' && (
        <InviteGeneratorCard creatorUsername={adminUsername} view="invites" />
      )}

      {section === 'bans' && <BanManagement />}
    </section>
  );
};
