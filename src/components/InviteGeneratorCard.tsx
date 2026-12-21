import React, { useEffect, useState } from 'react';
import {
  approveInviteRequest,
  createBatchInviteCodes,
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
  const [emailListInput, setEmailListInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    void Promise.all([listInviteCodes(), listInviteRequests()]).then(([codes, reqs]) => {
      setInvites(codes);
      setRequests(reqs);
      setNowMs(Date.now());
    });
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleBatchSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const parsedEmails = emailListInput
      .split(/[\n,;]+/)
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);

    const validEmails = parsedEmails.filter((item) => item.includes('@'));
    if (validEmails.length === 0) {
      setError('Cole pelo menos um e-mail válido (ou vários separados por linha ou vírgula).');
      return;
    }

    setBusy(true);
    try {
      const { results } = await createBatchInviteCodes(creatorUsername, validEmails);
      const updatedCodes = await listInviteCodes();
      setInvites(updatedCodes);
      setEmailListInput('');

      const sentCount = results.filter((r) => r.ok && r.emailSent).length;
      const createdOnlyCount = results.filter((r) => r.ok && !r.emailSent).length;
      const failedCount = results.filter((r) => !r.ok).length;

      const summaryParts: string[] = [];
      if (sentCount > 0) summaryParts.push(`✅ ${sentCount} convite(s) gerado(s) e enviado(s) por e-mail (validade 24h)`);
      if (createdOnlyCount > 0) {
        const firstErr = results.find((r) => r.ok && !r.emailSent)?.error;
        summaryParts.push(`⚠️ ${createdOnlyCount} código(s) criado(s) sem disparo automático (${firstErr ?? 'verifique Edge Function'})`);
      }
      if (failedCount > 0) summaryParts.push(`❌ ${failedCount} falha(s)`);

      setStatusMessage(summaryParts.join(' · '));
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
        setError(`Falha ao reenviar para ${inv.allowedEmail}: ${dispatch.error ?? 'verifique Edge Function'}`);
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
        setStatusMessage(`✅ Pedido aprovado! Código ${res.invite.code} (24h) enviado para ${req.requesterEmail}.`);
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
        <span className="portal-eyebrow">BETA FECHADO · TOKEN 24H COM RENOVAÇÃO ONLINE</span>
        <h3 style={{ margin: '4px 0' }}>Gerar e Enviar Convites por E-mail</h3>
        <p className="portal-muted" style={{ margin: 0 }}>
          Cole uma lista de e-mails (um por linha ou separados por vírgula). Cada token dura 24h e renova sozinho se o jogador estiver online no vencimento.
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
        onSubmit={handleBatchSend}
        style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}
      >
        <textarea
          className="arena-enemy-select"
          rows={3}
          value={emailListInput}
          onChange={(e) => setEmailListInput(e.target.value)}
          placeholder={"amigo1@email.com\namigo2@email.com, amigo3@email.com"}
          required
        />

        <button
          type="submit"
          className="portal-btn portal-btn--primary"
          style={{ alignSelf: 'flex-start' }}
          disabled={busy}
        >
          {busy ? 'Gerando e enviando...' : 'Gerar Tokens (24h) e Enviar por E-mail'}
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
          {invites.slice(0, 12).map((inv) => {
            const isExpired = nowMs !== null && new Date(inv.expiresAt).getTime() <= nowMs;
            const expLabel = new Date(inv.expiresAt).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <li
                key={inv.code}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}
              >
                <span>
                  <strong>{inv.code}</strong>
                  {inv.allowedEmail ? ` · ${inv.allowedEmail}` : ''} ·{' '}
                  {isExpired
                    ? 'Expirado (24h)'
                    : inv.active
                      ? `Ativo até ${expLabel}`
                      : `Em uso (renova até ${expLabel})`}
                </span>
                {inv.allowedEmail && !isExpired && (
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
            );
          })}
        </ul>
      )}
    </section>
  );
};
