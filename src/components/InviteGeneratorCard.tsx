import React, { useEffect, useState } from 'react';
import { createInviteCode, listInviteCodes, type InviteCodeRecord } from '../engine/inviteStore';

interface InviteGeneratorCardProps {
  creatorUsername: string;
}

export const InviteGeneratorCard: React.FC<InviteGeneratorCardProps> = ({ creatorUsername }) => {
  const [invites, setInvites] = useState<InviteCodeRecord[]>([]);
  const [allowedEmail, setAllowedEmail] = useState('');
  const [maxUses, setMaxUses] = useState(1);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void listInviteCodes().then(setInvites);
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanEmail = allowedEmail.trim().toLowerCase();
    if (cleanEmail && !cleanEmail.includes('@')) {
      setError('Informe um e-mail válido ou deixe em branco para convite livre.');
      return;
    }

    setBusy(true);
    try {
      const res = await createInviteCode(creatorUsername, maxUses, cleanEmail || undefined);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setInvites((prev) => [res.invite, ...prev]);
      const shareText = res.invite.allowedEmail
        ? `E-mail: ${res.invite.allowedEmail} | Código: ${res.invite.code}`
        : res.invite.code;
      await navigator.clipboard?.writeText(shareText);
      setCopiedText(shareText);
      setAllowedEmail('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="portal-card" style={{ marginTop: 16 }}>
      <div>
        <span className="portal-eyebrow">BETA FECHADO · WHITELIST POR E-MAIL</span>
        <h3 style={{ margin: '4px 0' }}>Registrar E-mails e Gerar Convites</h3>
        <p className="portal-muted" style={{ margin: 0 }}>
          Vincule o código ao e-mail do amigo para ele receber e resgatar o acesso.
        </p>
      </div>

      <form
        onSubmit={handleGenerate}
        style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}
      >
        <input
          type="email"
          className="arena-enemy-select"
          style={{ flex: '1 1 240px' }}
          value={allowedEmail}
          onChange={(e) => setAllowedEmail(e.target.value)}
          placeholder="E-mail do amigo (ex.: amigo@email.com)"
        />

        <select
          className="arena-enemy-select"
          value={maxUses}
          onChange={(e) => setMaxUses(Number(e.target.value))}
        >
          <option value={1}>1 uso</option>
          <option value={3}>3 usos</option>
          <option value={5}>5 usos</option>
        </select>

        <button type="submit" className="portal-btn portal-btn--primary" disabled={busy}>
          {busy ? 'Gerando...' : 'Registrar e Copiar'}
        </button>
      </form>

      {error && <p className="portal-error" style={{ marginTop: 8 }}>{error}</p>}
      {copiedText && (
        <p style={{ color: '#7ed957', margin: '10px 0 0' }}>
          Copiado: <strong>{copiedText}</strong>
        </p>
      )}

      {invites.length > 0 && (
        <ul className="portal-about-list" style={{ marginTop: 12 }}>
          {invites.slice(0, 10).map((inv) => {
            const shareText = inv.allowedEmail
              ? `E-mail: ${inv.allowedEmail} | Código: ${inv.code}`
              : inv.code;
            return (
              <li
                key={inv.code}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}
              >
                <span>
                  <strong>{inv.code}</strong>
                  {inv.allowedEmail ? ` · ${inv.allowedEmail}` : ' · Qualquer e-mail'} · Usos:{' '}
                  {inv.usesCount}/{inv.maxUses} ({inv.active ? 'Ativo' : 'Esgotado'})
                </span>
                <button
                  type="button"
                  className="portal-btn"
                  onClick={() => {
                    void navigator.clipboard?.writeText(shareText);
                    setCopiedText(shareText);
                  }}
                >
                  Copiar
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
