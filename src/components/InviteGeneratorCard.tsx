import React, { useEffect, useState } from 'react';
import {
  approveInviteRequest,
  createInviteCode,
  listInviteCodes,
  listInviteRequests,
  type InviteCodeRecord,
  type InviteRequestRecord,
} from '../engine/inviteStore';

interface InviteGeneratorCardProps {
  creatorUsername: string;
}

export const InviteGeneratorCard: React.FC<InviteGeneratorCardProps> = ({ creatorUsername }) => {
  const [invites, setInvites] = useState<InviteCodeRecord[]>([]);
  const [requests, setRequests] = useState<InviteRequestRecord[]>([]);
  const [allowedEmail, setAllowedEmail] = useState('');
  const [maxUses, setMaxUses] = useState(1);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void Promise.all([listInviteCodes(), listInviteRequests()]).then(([codes, reqs]) => {
      setInvites(codes);
      setRequests(reqs);
    });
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

  const handleApproveRequest = async (req: InviteRequestRecord) => {
    setError(null);
    setBusy(true);
    try {
      const res = await approveInviteRequest(req, creatorUsername);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setInvites((prev) => [res.invite, ...prev]);
      setRequests((prev) =>
        prev.map((item) =>
          item.id === req.id ? { ...item, status: 'approved', issuedCode: res.invite.code } : item
        )
      );

      const subject = encodeURIComponent('Seu convite para o Jujutsu Cards');
      const body = encodeURIComponent(
        `Fala ${req.requesterName}!\n\nSeu acesso ao Jujutsu Cards foi liberado.\nE-mail autorizado: ${req.requesterEmail}\nCódigo de convite: ${res.invite.code}\n\nCole o código na tela inicial para criar sua conta.`
      );
      await navigator.clipboard?.writeText(res.invite.code);

      if (res.emailDispatched) {
        setCopiedText(`E-mail enviado automaticamente para ${req.requesterEmail} (${res.invite.code})!`);
      } else {
        setCopiedText(`Código ${res.invite.code} gerado e copiado! Abrindo envio para ${req.requesterEmail}...`);
        window.open(`mailto:${req.requesterEmail}?subject=${subject}&body=${body}`, '_blank');
      }
    } finally {
      setBusy(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <section className="portal-card" style={{ marginTop: 16 }}>
      <div>
        <span className="portal-eyebrow">BETA FECHADO · CONVITES & SOLICITAÇÕES</span>
        <h3 style={{ margin: '4px 0' }}>Gerador de Convites e Pedidos por E-mail</h3>
        <p className="portal-muted" style={{ margin: 0 }}>
          Aprove pedidos de amigos ou registre um e-mail manualmente para gerar o código.
        </p>
      </div>

      {pendingRequests.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <strong style={{ color: '#facc15' }}>
            Solicitações Aguardando Aprovação ({pendingRequests.length})
          </strong>
          <ul className="portal-about-list" style={{ marginTop: 8 }}>
            {pendingRequests.map((req) => (
              <li
                key={req.id}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}
              >
                <span>
                  <strong>{req.requesterName}</strong> · {req.requesterEmail}
                </span>
                <button
                  type="button"
                  className="portal-btn portal-btn--primary"
                  disabled={busy}
                  onClick={() => handleApproveRequest(req)}
                >
                  Aprovar e Enviar por E-mail
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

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
          {copiedText}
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
                    setCopiedText(`Copiado: ${shareText}`);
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
