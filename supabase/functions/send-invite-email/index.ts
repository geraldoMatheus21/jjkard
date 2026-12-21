import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const resendKey = Deno.env.get('RESEND_API_KEY');
    const fromEmail = Deno.env.get('INVITE_FROM_EMAIL') ?? 'Jujutsu Cards <onboarding@resend.dev>';

    if (!resendKey) {
      return new Response(
        JSON.stringify({ ok: false, error: 'RESEND_API_KEY não configurada nos Secrets do Supabase.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { to, name, code, invitedBy } = await req.json();
    const cleanTo = String(to ?? '').trim().toLowerCase();
    const cleanCode = String(code ?? '').trim().toUpperCase();
    const cleanName = String(name ?? 'Feiticeiro').trim();
    const sender = String(invitedBy ?? 'Bené Tk').trim();

    if (!cleanTo.includes('@') || !cleanCode) {
      return new Response(
        JSON.stringify({ ok: false, error: 'E-mail de destino ou código de convite ausente.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [cleanTo],
        subject: `Seu código de convite para o Jujutsu Cards: ${cleanCode}`,
        html: `
          <div style="font-family: Arial, sans-serif; background:#0f172a; color:#f8fafc; padding:24px; border-radius:12px;">
            <h2 style="color:#60a5fa; margin-top:0;">Bem-vindo ao Jujutsu Cards</h2>
            <p>Fala, <strong>${cleanName}</strong>! <strong>${sender}</strong> liberou seu acesso ao beta fechado.</p>
            <p><strong>E-mail autorizado:</strong> ${cleanTo}</p>
            <div style="background:#1e293b; border:1px solid #3b82f6; padding:14px 18px; border-radius:8px; font-size:20px; font-weight:bold; letter-spacing:2px; color:#93c5fd; margin:16px 0;">
              ${cleanCode}
            </div>
            <p style="color:#cbd5e1; font-size:14px;">Cole esse código na tela inicial do Jujutsu Cards usando este mesmo e-mail para criar sua conta.</p>
          </div>
        `,
        text: `Fala ${cleanName}!\n\n${sender} liberou seu acesso ao Jujutsu Cards.\nE-mail autorizado: ${cleanTo}\nCódigo de convite: ${cleanCode}\n\nCole esse código na tela inicial do jogo usando este mesmo e-mail para criar sua conta.`,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return new Response(
        JSON.stringify({ ok: false, error: data?.message ?? 'Falha ao enviar e-mail pelo Resend.' }),
        { status: res.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ ok: true, id: data?.id ?? null }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Erro interno no envio.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
