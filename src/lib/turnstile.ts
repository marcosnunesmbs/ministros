import "server-only";

// Verificação do Cloudflare Turnstile no servidor.
// Docs: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const TURNSTILE_FIELD = "cf-turnstile-response";

/** Site key pública, lida em runtime e passada ao client como prop. */
export function getTurnstileSiteKey(): string | undefined {
  return process.env.TURNSTILE_SITE_KEY || undefined;
}

function isConfigured(): boolean {
  return !!(process.env.TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY);
}

let warned = false;

export type TurnstileResult = { ok: true } | { ok: false; error: string };

/**
 * Valida o token do widget. Sem chaves configuradas:
 * - em desenvolvimento, libera (com aviso no log);
 * - em produção, bloqueia — para não ficar sem proteção por engano.
 */
export async function verifyTurnstile(token: FormDataEntryValue | null, ip?: string): Promise<TurnstileResult> {
  if (!isConfigured()) {
    if (process.env.NODE_ENV === "production") {
      console.error("[turnstile] TURNSTILE_SITE_KEY/TURNSTILE_SECRET_KEY não configuradas: login e cadastro bloqueados.");
      return { ok: false, error: "Verificação anti-robô indisponível. Tente mais tarde." };
    }
    if (!warned) {
      console.warn("[turnstile] chaves não configuradas: captcha desativado em desenvolvimento.");
      warned = true;
    }
    return { ok: true };
  }

  if (typeof token !== "string" || !token || token.length > 2048) {
    return { ok: false, error: "Confirme que você não é um robô." };
  }

  const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token });
  if (ip && ip !== "unknown") body.set("remoteip", ip);

  try {
    const res = await fetch(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(8000) });
    const data = (await res.json()) as { success: boolean; "error-codes"?: string[] };
    if (data.success) return { ok: true };
    const codes = data["error-codes"] ?? [];
    if (codes.includes("timeout-or-duplicate")) {
      return { ok: false, error: "A verificação expirou. Confirme novamente que você não é um robô." };
    }
    if (codes.some((c) => c.startsWith("missing-input-secret") || c.startsWith("invalid-input-secret"))) {
      console.error("[turnstile] secret inválida:", codes);
    }
    return { ok: false, error: "Não foi possível confirmar que você não é um robô. Tente novamente." };
  } catch (err) {
    console.error("[turnstile] falha ao validar token:", err);
    return { ok: false, error: "Não foi possível validar a verificação anti-robô. Tente novamente." };
  }
}
