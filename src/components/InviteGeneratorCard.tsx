import React, { useEffect, useState } from 'react';
import { createInviteCode, listInviteCodes, type InviteCodeRecord } from '../engine/inviteStore';

interface InviteGeneratorCardProps {
  creatorUsername: string;
}

export const InviteGeneratorCard: React.FC<InviteGeneratorCardProps> = ({ creatorUsername }) => {
  const [invites, setInvites] = useState<InviteCodeRecord[]>([]);
  const [maxUses, setMaxUses] = useState(1);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void listInviteCodes().then(setInvites);
  }, []);

  const handleGenerate = async () => {
    setBusy(true);
    try {
      const res = await createInviteCode(creatorUsername, maxUses);
      if (res.ok) {
        setInvites((prev) => [res.invite, ...prev]);
        await navigator.clipboard?.writeText(res.invite.code);
        setCopiedCode(res.invite.code);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="portal-card" style={{ marginTop: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <span className="portal-eyebrow">BETA FECHADO · CONVITES</span>
          <h3 style={{ margin: '4px 0' }}>Gerador de Códigos de Convite</h3>
          <p className="portal-muted" style={{ margin: 0 }}>
            Gere um código exclusivo para liberar o cadastro de amigos.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select
            className="arena-enemy-select"
            value={maxUses}
            onChange={(e) => setMaxUses(Number(e.target.value))}
          >
            <option value={1}>1 amigo (uso único)</option>
            <option value={3}>3 amigos</option>
            <option value={5}>5 amigos</option>
          </select>

          <button
            type="button"
            className="portal-btn portal-btn--primary"
            disabled={busy}
            onClick={handleGenerate}
          >
            {busy ? 'Gerando...' : 'Gerar e Copiar Código'}
          </button>
        </div>
      </div>

      {copiedCode && (
        <p style={{ color: '#7ed957', margin: '10px 0 0' }}>
          Código <strong>{copiedCode}</strong> copiado para a área de transferência!
        </p>
      )}

      {invites.length > 0 && (
        <ul className="portal-about-list" style={{ marginTop: 12 }}>
          {invites.slice(0, 8).map((inv) => (
            <li key={inv.code} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span>
                <strong>{inv.code}</strong> · Usos: {inv.usesCount}/{inv.maxUses} ({inv.active ? 'Ativo' : 'Esgotado'})
              </span>
              <button
                type="button"
                className="portal-btn"
                onClick={() => {
                  void navigator.clipboard?.writeText(inv.code);
                  setCopiedCode(inv.code);
                }}
              >
                Copiar
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
