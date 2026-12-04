import "server-only";
import { Resend } from "resend";

// Envio de e-mails transacionais via Resend (https://resend.com/docs).

let client: Resend | null = null;

function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  client ??= new Resend(key);
  return client;
}

function fromAddress(): string {
  // onboarding@resend.dev só entrega para o e-mail da própria conta Resend; em produção use um domínio verificado.
  return process.env.EMAIL_FROM || "Time de Ministros <onboarding@resend.dev>";
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

interface SendArgs {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
}

async function send({ idempotencyKey, ...email }: SendArgs): Promise<boolean> {
  const resend = getResend();
  if (!resend) {
    if (process.env.NODE_ENV === "production") {
      console.error("[email] RESEND_API_KEY não configurada: e-mail não enviado.");
      return false;
    }
    console.warn(`[email] RESEND_API_KEY não configurada; e-mail para ${email.to} exibido aqui:\n${email.text}`);
    return true;
  }

  // Tenta de novo só em rate limit / erro do servidor, com a mesma chave de idempotência.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { error } = await resend.emails.send({ from: fromAddress(), ...email }, { idempotencyKey });
    if (!error) return true;
    const status = (error as { statusCode?: number | null }).statusCode ?? 0;
    const retryable = status === 429 || status >= 500;
    console.error(`[email] falha ao enviar (${status}): ${error.message}`);
    if (!retryable) return false;
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
  return false;
}

export async function sendPasswordResetEmail(opts: {
  to: string;
  name?: string;
  link: string;
  expiresInMinutes: number;
  resetId: string;
}): Promise<boolean> {
  const greeting = opts.name ? `Olá, ${opts.name}!` : "Olá!";
  const link = escapeHtml(opts.link);
  return send({
    to: opts.to,
    subject: "Redefinir sua senha · Time de Ministros",
    idempotencyKey: `password-reset/${opts.resetId}`,
    text: [
      greeting,
      "",
      "Recebemos um pedido para redefinir a senha da sua conta no Time de Ministros.",
      `Abra o link abaixo para criar uma nova senha (vale por ${opts.expiresInMinutes} minutos e só pode ser usado uma vez):`,
      "",
      opts.link,
      "",
      "Se não foi você, ignore este e-mail: sua senha continua a mesma.",
    ].join("\n"),
    html: `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;padding:32px">
        <tr><td>
          <div style="display:inline-block;background:#047857;color:#fcd34d;font-weight:bold;border-radius:6px;padding:4px 8px;font-size:14px">TM</div>
          <h1 style="font-size:20px;margin:24px 0 8px">${escapeHtml(greeting)}</h1>
          <p style="font-size:15px;line-height:1.5;margin:0 0 24px">
            Recebemos um pedido para redefinir a senha da sua conta no <strong>Time de Ministros</strong>.
          </p>
          <a href="${link}" style="display:inline-block;background:#047857;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">
            Criar nova senha
          </a>
          <p style="font-size:13px;line-height:1.5;color:#57534e;margin:24px 0 0">
            O link vale por ${opts.expiresInMinutes} minutos e só pode ser usado uma vez.
            Se não foi você, ignore este e-mail: sua senha continua a mesma.
          </p>
          <p style="font-size:12px;line-height:1.5;color:#a8a29e;margin:16px 0 0;word-break:break-all">${link}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`,
  });
}
