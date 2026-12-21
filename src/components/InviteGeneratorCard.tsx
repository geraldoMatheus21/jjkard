import React, { useEffect, useState } from 'react';
import {
  approveInviteRequest,
  createInviteCode,
  listInviteCodes,
  listInviteRequests,
  sendInviteCodeEmail,
  type InviteCodeRecord,
  type InviteRequestRecord,
} from '../engine/inviteStore';

interface InviteGeneratorCardProps {
  creatorUsername: string;
}

export const InviteGeneratorCard: React.FC<InviteGeneratorCardProps> = ({ creatorUsername }) => {
  const [invites, setInvites] = useState<InviteCodeRecord[]>([]);
  const [requests, setRequests] = useState<InviteRequestRecord[]>([]);
  const [targetEmail, setTargetEmail] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void Promise.all([listInviteCodes(), listInviteRequests()]).then(([codes, reqs]) => {
      setInvites(codes);
      setRequests(reqs);
    });
  }, []);

  const handleGenerateAndSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setError('Digite o e-mail do amigo para enviar o código de convite.');
      return;
    }

    setBusy(true);
    try {
      const res = await createInviteCode(creatorUsername, 1, cleanEmail);
      if (!res.ok) {
        setError(res.error);
        return;
      }

      setInvites((prev) => [res.invite, ...prev]);
      setTargetEmail('');

      if (res.emailSent) {
        setStatusMessage(`✅ Código ${res.invite.code} gerado e enviado para ${cleanEmail}!`);
      } else {
        setStatusMessage(
          `⚠️ Código ${res.invite.code} criado para ${cleanEmail}, mas o disparo automático falhou (${res.emailError ?? 'Edge Function send-invite-email pendente'}).`
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async (inv: InviteCodeRecord) => {
    if (!inv.allowedEmail) return;
    setError(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const dispatch = await sendInviteCodeEmail({
        to: inv.allowedEmail,
        code: inv.code,
        invitedBy: creatorUsername,
      });
      if (dispatch.sent) {
        setStatusMessage(`✅ Código ${inv.code} reenviado para ${inv.allowedEmail}!`);
      } else {
        setError(`Não foi possível enviar para ${inv.allowedEmail}: ${dispatch.error ?? 'verifique a Edge Function'}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleApproveRequest = async (req: InviteRequestRecord) => {
    setError(null);
    setStatusMessage(null);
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

      if (res.emailDispatched) {
        setStatusMessage(`✅ Pedido aprovado! Código ${res.invite.code} enviado para ${req.requesterEmail}.`);
      } else {
        setStatusMessage(
          `⚠️ Pedido aprovado (${res.invite.code}), mas o envio automático falhou: ${res.emailError ?? 'Edge Function pendente'}.`
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <section className="portal-card" style={{ marginTop: 16 }}>
      <div>
        <span className="portal-eyebrow">BETA FECHADO · ENVIO POR E-MAIL</span>
        <h3 style={{ margin: '4px 0' }}>Gerar e Enviar Código de Convite por E-mail</h3>
        <p className="portal-muted" style={{ margin: 0 }}>
          Informe o e-mail do amigo para gerar um código único e disparar direto para a caixa de entrada dele.
        </p>
      </div>

      {pendingRequests.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <strong style={{ color: '#facc15' }}>
            Solicitações Pendentes ({pendingRequests.length})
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
                  Aprovar e Enviar E-mail
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form
        onSubmit={handleGenerateAndSend}
        style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}
      >
        <input
          type="email"
          className="arena-enemy-select"
          style={{ flex: '1 1 260px' }}
          value={targetEmail}
          onChange={(e) => setTargetEmail(e.target.value)}
          placeholder="E-mail do amigo (ex.: amigo@email.com)"
          required
        />

        <button type="submit" className="portal-btn portal-btn--primary" disabled={busy}>
          {busy ? 'Enviando...' : 'Gerar e Enviar por E-mail'}
        </button>
      </form>

      {error && <p className="portal-error" style={{ marginTop: 8 }}>{error}</p>}
      {statusMessage && (
        <p style={{ color: '#7ed957', margin: '10px 0 0', fontSize: '0.92rem' }}>
          {statusMessage}
        </p>
      )}

      {invites.length > 0 && (
        <ul className="portal-about-list" style={{ marginTop: 12 }}>
          {invites.slice(0, 10).map((inv) => (
            <li
              key={inv.code}
              style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}
            >
              <span>
                <strong>{inv.code}</strong>
                {inv.allowedEmail ? ` · ${inv.allowedEmail}` : ''} ·{' '}
                {inv.active ? 'Aguardando uso' : 'Usado'}
              </span>
              {inv.allowedEmail && inv.active && (
                <button
                  type="button"
                  className="portal-btn"
                  disabled={busy}
                  onClick={() => handleResend(inv)}
                >
                  Reenviar E-mail
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
