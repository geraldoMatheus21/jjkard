import React, { useEffect, useState } from 'react';
import {
  approveInviteRequest,
  createBatchInviteCodes,
  listInviteCodes,
  listInviteRequests,
  rejectInviteRequest,
  sendInviteCodeEmail,
  type InviteCodeRecord,
  type InviteRequestRecord,
} from '../engine/inviteStore';

interface InviteGeneratorCardProps {
  creatorUsername: string;
  view?: 'all' | 'requests' | 'invites';
}

type RequestTab = 'pending' | 'approved' | 'rejected';

export const InviteGeneratorCard: React.FC<InviteGeneratorCardProps> = ({
  creatorUsername,
  view = 'all',
}) => {
  const [invites, setInvites] = useState<InviteCodeRecord[]>([]);
  const [requests, setRequests] = useState<InviteRequestRecord[]>([]);
  const [activeTab, setActiveTab] = useState<RequestTab>('pending');
  const [emailListInput, setEmailListInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  const loadAll = async () => {
    const [codes, reqs] = await Promise.all([listInviteCodes(), listInviteRequests()]);
    setInvites(codes);
    setRequests(reqs);
    setNowMs(Date.now());
  };

  useEffect(() => {
    let active = true;
    Promise.all([listInviteCodes(), listInviteRequests()])
      .then(([codes, reqs]) => {
        if (!active) return;
        setInvites(codes);
        setRequests(reqs);
        setNowMs(Date.now());
      })
      .catch(() => {
        if (!active) return;
        setNowMs(Date.now());
      });

    const timer = window.setInterval(() => {
      if (active) setNowMs(Date.now());
    }, 60_000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const handleRefresh = async () => {
    setError(null);
    setBusy(true);
    try {
      await loadAll();
      setStatusMessage('Lista de solicitações e convites atualizada.');
    } finally {
      setBusy(false);
    }
  };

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
      if (sentCount > 0) summaryParts.push(`✅ ${sentCount} convite(s) enviado(s) por e-mail (24h)`);
      if (createdOnlyCount > 0) {
        const firstErr = results.find((r) => r.ok && !r.emailSent)?.error;
        summaryParts.push(
          `⚠️ ${createdOnlyCount} código(s) criado(s) sem envio automático (${firstErr ?? 'verifique Edge Function'})`
        );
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
        setError(
          `Falha ao reenviar para ${inv.allowedEmail}: ${dispatch.error ?? 'verifique Edge Function'}`
        );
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

  const handleRejectRequest = async (req: InviteRequestRecord) => {
    setError(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const res = await rejectInviteRequest(req.id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setRequests((prev) =>
        prev.map((item) => (item.id === req.id ? { ...item, status: 'rejected' } : item))
      );
      setStatusMessage(`Solicitação de ${req.requesterEmail} marcada como recusada.`);
    } finally {
      setBusy(false);
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const approvedCount = requests.filter((r) => r.status === 'approved').length;
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length;
  const visibleRequests = requests.filter((r) => r.status === activeTab);

  return (
    <section
      className="portal-card"
      style={{
        marginTop: 16,
        border: '1px solid rgba(250, 204, 21, 0.45)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <span className="portal-eyebrow">ADMIN · CONVITES & APROVAÇÕES</span>
          <h3 style={{ margin: '4px 0' }}>
            {view === 'requests'
              ? 'Aprovação de contas'
              : view === 'invites'
                ? 'Gestão de convites (24h)'
                : 'Painel de Solicitações e Convites (24h)'}
          </h3>
          <p className="portal-muted" style={{ margin: 0 }}>
            {view === 'requests'
              ? 'Aprove ou recuse solicitações de acesso à conta.'
              : view === 'invites'
                ? 'Envie códigos em lote por e-mail.'
                : 'Aprove ou recuse pedidos feitos na tela inicial e envie códigos em lote por e-mail.'}
          </p>
        </div>
        <button type="button" className="portal-btn" disabled={busy} onClick={() => void handleRefresh()}>
          {busy ? 'Atualizando...' : 'Atualizar Lista'}
        </button>
      </div>

      {view !== 'invites' && (
      <div
        style={{
          marginTop: 14,
          padding: 12,
          borderRadius: 10,
          background: 'rgba(15, 23, 42, 0.65)',
          border: '1px solid rgba(148, 163, 184, 0.25)',
        }}
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <button
            type="button"
            className={`portal-btn ${activeTab === 'pending' ? 'portal-btn--primary' : ''}`}
            onClick={() => setActiveTab('pending')}
          >
            Pendentes ({pendingCount})
          </button>
          <button
            type="button"
            className={`portal-btn ${activeTab === 'approved' ? 'portal-btn--primary' : ''}`}
            onClick={() => setActiveTab('approved')}
          >
            Aprovados ({approvedCount})
          </button>
          <button
            type="button"
            className={`portal-btn ${activeTab === 'rejected' ? 'portal-btn--primary' : ''}`}
            onClick={() => setActiveTab('rejected')}
          >
            Recusados ({rejectedCount})
          </button>
        </div>

        {visibleRequests.length === 0 ? (
          <p className="portal-muted" style={{ margin: 0 }}>
            {activeTab === 'pending' && 'Nenhuma solicitação pendente no momento.'}
            {activeTab === 'approved' && 'Nenhuma solicitação aprovada ainda.'}
            {activeTab === 'rejected' && 'Nenhuma solicitação recusada.'}
          </p>
        ) : (
          <ul className="portal-about-list" style={{ margin: 0 }}>
            {visibleRequests.map((req) => (
              <li
                key={req.id}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}
              >
                <span>
                  <strong>{req.requesterName}</strong> · {req.requesterEmail}
                  {req.issuedCode ? ` · Código: ${req.issuedCode}` : ''}
                </span>
                {req.status === 'pending' && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="portal-btn portal-btn--primary"
                      disabled={busy}
                      onClick={() => void handleApproveRequest(req)}
                    >
                      Aprovar e Enviar E-mail
                    </button>
                    <button
                      type="button"
                      className="portal-btn"
                      disabled={busy}
                      onClick={() => void handleRejectRequest(req)}
                    >
                      Recusar
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      )}

      {view !== 'requests' && (
      <form
        onSubmit={handleBatchSend}
        style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}
      >
        <textarea
          className="arena-enemy-select"
          rows={3}
          value={emailListInput}
          onChange={(e) => setEmailListInput(e.target.value)}
          placeholder={'amigo1@email.com\namigo2@email.com, amigo3@email.com'}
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
      )}

      {error && <p className="portal-error" style={{ marginTop: 8 }}>{error}</p>}
      {statusMessage && (
        <p style={{ color: '#7ed957', margin: '10px 0 0', fontSize: '0.92rem' }}>
          {statusMessage}
        </p>
      )}

      {view !== 'requests' && invites.length > 0 && (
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
                    onClick={() => void handleResend(inv)}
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
