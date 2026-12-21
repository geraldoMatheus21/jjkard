import React, { useState } from 'react';
import { InviteGeneratorCard } from './InviteGeneratorCard';

interface AdminSaasPanelProps {
  adminUsername: string;
}

type AdminSection = 'overview' | 'accounts' | 'invites';

export const AdminSaasPanel: React.FC<AdminSaasPanelProps> = ({ adminUsername }) => {
  const [section, setSection] = useState<AdminSection>('overview');

  return (
    <section className="portal-card" style={{ width: 'min(1100px, 100%)', margin: '24px auto' }}>
      <header className="portal-header">
        <div>
          <span className="portal-eyebrow">PAINEL SaaS · ADMINISTRADOR</span>
          <h2>Centro de administração</h2>
          <p className="portal-muted">Gerencie aprovações, convites e o acesso ao jogo.</p>
        </div>
      </header>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {([
          ['overview', 'Visão geral'],
          ['accounts', 'Aprovação de contas'],
          ['invites', 'Convites'],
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

      {section === 'overview' && (
        <div className="portal-grid">
          <article className="portal-card">
            <span className="portal-eyebrow">ACESSO</span>
            <h3>Área restrita</h3>
            <p className="portal-muted">Somente perfis administradores podem abrir esta tela.</p>
          </article>
          <article className="portal-card">
            <span className="portal-eyebrow">CONVITES</span>
            <h3>Fluxo de 24 horas</h3>
            <p className="portal-muted">Aprove solicitações e gere códigos vinculados a e-mails.</p>
          </article>
          <article className="portal-card">
            <span className="portal-eyebrow">ADMIN</span>
            <h3>{adminUsername}</h3>
            <p className="portal-muted">Sessão administrativa ativa.</p>
          </article>
        </div>
      )}

      {section === 'accounts' && (
        <InviteGeneratorCard creatorUsername={adminUsername} view="requests" />
      )}

      {section === 'invites' && (
        <InviteGeneratorCard creatorUsername={adminUsername} view="invites" />
      )}
    </section>
  );
};
