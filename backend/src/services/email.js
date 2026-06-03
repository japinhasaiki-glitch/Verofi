// Serviço de e-mail via API HTTP do Resend (sem dependência extra — usa fetch nativo).
// Fica inativo enquanto RESEND_API_KEY estiver vazia (mesmo padrão de Belvo/IA).
const logger = require('../config/logger');

function emailConfigurado() {
  return Boolean(process.env.RESEND_API_KEY);
}

// Remetente: em produção use um domínio verificado no Resend (ex.: 'Verofi <nao-responda@verofi.com.br>').
// O fallback 'onboarding@resend.dev' funciona para testes no sandbox do Resend.
function remetente() {
  return process.env.RESEND_FROM || 'Verofi <onboarding@resend.dev>';
}

async function enviarEmail({ to, subject, html }) {
  if (!emailConfigurado()) {
    const err = new Error('E-mail não configurado (RESEND_API_KEY vazia).');
    err.code = 'EMAIL_NAO_CONFIGURADO';
    throw err;
  }

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: remetente(), to, subject, html }),
  });

  if (!resp.ok) {
    const texto = await resp.text().catch(() => '');
    logger.error('Falha ao enviar e-mail (Resend)', { status: resp.status, body: texto.slice(0, 300) });
    throw new Error('Falha ao enviar o e-mail.');
  }
  return resp.json().catch(() => ({}));
}

// Template do e-mail de recuperação de senha (código de 6 dígitos).
async function enviarCodigoRecuperacao(to, codigo) {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#1a1a2e">
      <h2 style="color:#6C47FF">Verofi — Recuperação de senha</h2>
      <p>Recebemos um pedido para redefinir sua senha. Use o código abaixo no app:</p>
      <p style="font-size:32px;font-weight:800;letter-spacing:6px;color:#6C47FF;margin:24px 0">${codigo}</p>
      <p style="color:#666">Este código expira em 15 minutos. Se você não pediu, ignore este e-mail —
      sua senha continua a mesma.</p>
    </div>`;
  return enviarEmail({ to, subject: 'Seu código de recuperação — Verofi', html });
}

module.exports = { emailConfigurado, enviarEmail, enviarCodigoRecuperacao };
