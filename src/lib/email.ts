import "server-only";
import { Resend } from "resend";
import { BRAND, MIDCAST, SITE_NAME } from "@/lib/brand";
import { track } from "@/lib/metrics";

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

// ---------- Layout comum ----------

const C = {
  page: "#f5f5f4",
  card: BRAND.white,
  text: "#1c1917",
  muted: "#57534e",
  faint: "#a8a29e",
  border: "#e7e5e4",
  green: BRAND.green,
  gold: BRAND.gold,
};

const FOOTER_LINKS: { label: string; href: string }[] = [
  { label: "Spotify", href: MIDCAST.links.spotify },
  { label: "Instagram", href: MIDCAST.links.instagram },
  { label: "Bluesky", href: MIDCAST.links.bluesky },
  { label: "Feed RSS", href: MIDCAST.links.rss },
];

/** Botão "à prova de cliente de e-mail" (link estilizado). */
function button(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;background:${C.green};color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">${escapeHtml(label)}</a>`;
}

/**
 * Moldura de todos os e-mails: cabeçalho com a marca, conteúdo e rodapé com os idealizadores (Midcast).
 * `preheader` é o resumo que aparece na caixa de entrada, ao lado do assunto.
 */
function layout({ preheader, body }: { preheader: string; body: string }): string {
  const links = FOOTER_LINKS.map(
    (l) => `<a href="${escapeHtml(l.href)}" style="color:${C.green};text-decoration:none;font-weight:bold">${escapeHtml(l.label)}</a>`,
  ).join(`<span style="color:${C.faint}">&nbsp;&middot;&nbsp;</span>`);

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(SITE_NAME)}</title></head>
<body style="margin:0;background:${C.page};font-family:Arial,Helvetica,sans-serif;color:${C.text}">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
        <tr><td style="padding:0 4px 16px">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="background:${C.green};color:${C.gold};font-weight:bold;border-radius:6px;padding:4px 8px;font-size:14px">TM</td>
            <td style="padding-left:10px;font-weight:bold;font-size:15px">${escapeHtml(SITE_NAME)}</td>
          </tr></table>
        </td></tr>
        <tr><td style="background:${C.card};border-radius:12px;padding:32px">
          ${body}
        </td></tr>
        <tr><td style="padding:24px 8px 0">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.border}">
            <tr><td style="padding-top:20px">
              <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                <td style="vertical-align:middle">
                  <a href="${escapeHtml(MIDCAST.url)}"><img src="${escapeHtml(MIDCAST.logo)}" width="44" height="44" alt="${escapeHtml(MIDCAST.name)}" style="display:block;border-radius:10px;border:0"></a>
                </td>
                <td style="vertical-align:middle;padding-left:12px">
                  <p style="margin:0;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${C.green};font-weight:bold">Idealizado por</p>
                  <p style="margin:2px 0 0;font-size:16px;font-weight:bold"><a href="${escapeHtml(MIDCAST.url)}" style="color:${C.text};text-decoration:none">${escapeHtml(MIDCAST.name)}</a></p>
                </td>
              </tr></table>
              <p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:${C.muted}">Ouça e acompanhe o podcast: ${links}</p>
              <p style="margin:14px 0 0;font-size:12px;line-height:1.5;color:${C.faint}">
                ${escapeHtml(SITE_NAME)} é um projeto lúdico e não oficial, sem vínculo com o Governo Federal.
                Você recebeu este e-mail porque tem uma conta no ${escapeHtml(SITE_NAME)}.
              </p>
            </td></tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

/** Rodapé da versão em texto puro (clientes sem HTML). */
function textFooter(): string {
  return [
    "",
    "—",
    `Idealizado por ${MIDCAST.name} (${MIDCAST.url})`,
    ...FOOTER_LINKS.map((l) => `${l.label}: ${l.href}`),
    "",
    `${SITE_NAME} é um projeto lúdico e não oficial, sem vínculo com o Governo Federal.`,
  ].join("\n");
}

// ---------- E-mails ----------

/** Assunto, HTML e texto de um e-mail (sem enviar): usado no envio e na prévia do admin. */
export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export interface PasswordResetEmailData {
  name?: string;
  link: string;
  expiresInMinutes: number;
}

export function renderPasswordResetEmail(opts: PasswordResetEmailData): RenderedEmail {
  const greeting = opts.name ? `Olá, ${opts.name}!` : "Olá!";
  return {
    subject: `Redefinir sua senha · ${SITE_NAME}`,
    text: [
      greeting,
      "",
      `Recebemos um pedido para redefinir a senha da sua conta no ${SITE_NAME}.`,
      `Abra o link abaixo para criar uma nova senha (vale por ${opts.expiresInMinutes} minutos e só pode ser usado uma vez):`,
      "",
      opts.link,
      "",
      "Se não foi você, ignore este e-mail: sua senha continua a mesma.",
      textFooter(),
    ].join("\n"),
    html: layout({
      preheader: `Crie uma nova senha. O link vale por ${opts.expiresInMinutes} minutos.`,
      body: `
          <h1 style="font-size:20px;margin:0 0 8px">${escapeHtml(greeting)}</h1>
          <p style="font-size:15px;line-height:1.5;margin:0 0 24px">
            Recebemos um pedido para redefinir a senha da sua conta no <strong>${escapeHtml(SITE_NAME)}</strong>.
          </p>
          ${button(opts.link, "Criar nova senha")}
          <p style="font-size:13px;line-height:1.5;color:${C.muted};margin:24px 0 0">
            O link vale por ${opts.expiresInMinutes} minutos e só pode ser usado uma vez.
            Se não foi você, ignore este e-mail: sua senha continua a mesma.
          </p>
          <p style="font-size:12px;line-height:1.5;color:${C.faint};margin:16px 0 0;word-break:break-all">${escapeHtml(opts.link)}</p>`,
    }),
  };
}

export async function sendPasswordResetEmail(
  opts: PasswordResetEmailData & { to: string; resetId: string },
): Promise<boolean> {
  const ok = await send({
    ...renderPasswordResetEmail(opts),
    to: opts.to,
    idempotencyKey: `password-reset/${opts.resetId}`,
  });
  track.email("password_reset", ok);
  return ok;
}

export interface WelcomeEmailData {
  name?: string;
  /** URL base do app (getAppUrl), para os links do e-mail. */
  appUrl: string;
}

export function renderWelcomeEmail(opts: WelcomeEmailData): RenderedEmail {
  const greeting = opts.name ? `Bem-vindo(a), ${opts.name}!` : "Bem-vindo(a)!";
  const montar = `${opts.appUrl}/montar`;
  const ranking = `${opts.appUrl}/ranking`;
  const steps = [
    ["Escale", "uma figura política para cada ministério do governo."],
    ["Compartilhe", "o seu time com um link e chame a galera para montar o deles."],
    ["Compare", "no ranking quem foi mais escalado para cada cargo."],
  ];

  return {
    subject: `Bem-vindo(a) ao ${SITE_NAME}!`,
    text: [
      greeting,
      "",
      `Sua conta no ${SITE_NAME} está pronta. Agora é com você: monte o seu time de ministros.`,
      "",
      ...steps.map(([verb, rest]) => `- ${verb} ${rest}`),
      "",
      `Montar meu time: ${montar}`,
      `Ver o ranking: ${ranking}`,
      textFooter(),
    ].join("\n"),
    html: layout({
      preheader: "Sua conta está pronta. Monte o seu time de ministros!",
      body: `
          <h1 style="font-size:22px;margin:0 0 8px">${escapeHtml(greeting)}</h1>
          <p style="font-size:15px;line-height:1.5;margin:0 0 20px">
            Sua conta no <strong>${escapeHtml(SITE_NAME)}</strong> está pronta. Agora é com você: monte o seu time de ministros.
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px">
            ${steps
              .map(
                ([verb, rest], i) => `<tr>
              <td style="vertical-align:top;width:32px;padding:6px 0">
                <div style="width:24px;height:24px;line-height:24px;border-radius:12px;background:#ecfdf5;color:${C.green};font-weight:bold;font-size:13px;text-align:center">${i + 1}</div>
              </td>
              <td style="padding:6px 0;font-size:15px;line-height:1.5"><strong>${escapeHtml(verb)}</strong> ${escapeHtml(rest)}</td>
            </tr>`,
              )
              .join("")}
          </table>
          ${button(montar, "Montar meu time")}
          <p style="font-size:14px;line-height:1.5;color:${C.muted};margin:20px 0 0">
            Curioso para ver as escolhas da galera? <a href="${escapeHtml(ranking)}" style="color:${C.green};font-weight:bold">Veja o ranking</a>.
          </p>`,
    }),
  };
}

export interface TermsUpdateEmailData {
  name?: string;
  /** Link assinado para revisar e aceitar a nova versão (vale sem login). */
  link: string;
  appUrl: string;
  versionLabel: string;
  /** Resumo do que mudou desde a versão que a pessoa aceitou. */
  changes: string[];
}

export function renderTermsUpdateEmail(opts: TermsUpdateEmailData): RenderedEmail {
  const greeting = opts.name ? `Olá, ${opts.name}!` : "Olá!";
  const termos = `${opts.appUrl}/termos`;
  const privacidade = `${opts.appUrl}/privacidade`;
  return {
    subject: `Atualizamos nossos Termos e a Política de privacidade · ${SITE_NAME}`,
    text: [
      greeting,
      "",
      `Atualizamos os Termos de uso e a Política de privacidade do ${SITE_NAME} (versão de ${opts.versionLabel}). O que mudou:`,
      "",
      ...opts.changes.map((c) => `- ${c}`),
      "",
      "Leia e confirme o aceite da nova versão pelo link abaixo (não precisa entrar na conta):",
      opts.link,
      "",
      `Termos de uso: ${termos}`,
      `Política de privacidade: ${privacidade}`,
      "",
      "Se preferir não aceitar, você pode excluir sua conta a qualquer momento em Minha conta.",
      textFooter(),
    ].join("\n"),
    html: layout({
      preheader: `O que mudou na versão de ${opts.versionLabel} e como confirmar.`,
      body: `
          <h1 style="font-size:20px;margin:0 0 8px">${escapeHtml(greeting)}</h1>
          <p style="font-size:15px;line-height:1.5;margin:0 0 16px">
            Atualizamos os <strong>Termos de uso</strong> e a <strong>Política de privacidade</strong> do
            ${escapeHtml(SITE_NAME)} (versão de ${escapeHtml(opts.versionLabel)}). O que mudou:
          </p>
          <ul style="font-size:15px;line-height:1.5;margin:0 0 24px;padding-left:20px">
            ${opts.changes.map((c) => `<li style="margin:0 0 6px">${escapeHtml(c)}</li>`).join("")}
          </ul>
          ${button(opts.link, "Revisar e aceitar")}
          <p style="font-size:14px;line-height:1.5;color:${C.muted};margin:20px 0 0">
            Leia os textos completos:
            <a href="${escapeHtml(termos)}" style="color:${C.green};font-weight:bold">Termos de uso</a> e
            <a href="${escapeHtml(privacidade)}" style="color:${C.green};font-weight:bold">Política de privacidade</a>.
            Se preferir não aceitar, você pode excluir sua conta a qualquer momento em Minha conta.
          </p>`,
    }),
  };
}

export async function sendTermsUpdateEmail(
  opts: TermsUpdateEmailData & { to: string; userId: string; version: string },
): Promise<boolean> {
  const ok = await send({
    ...renderTermsUpdateEmail(opts),
    to: opts.to,
    // Um aviso por conta e por versão.
    idempotencyKey: `terms-update/${opts.version}/${opts.userId}`,
  });
  track.email("terms_update", ok);
  return ok;
}

export async function sendWelcomeEmail(opts: WelcomeEmailData & { to: string; userId: string }): Promise<boolean> {
  const ok = await send({
    ...renderWelcomeEmail(opts),
    to: opts.to,
    // Uma por conta: o Resend ignora reenvios com a mesma chave (por 24h).
    idempotencyKey: `welcome/${opts.userId}`,
  });
  track.email("welcome", ok);
  return ok;
}
