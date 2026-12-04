import "server-only";
import { headers } from "next/headers";

/**
 * URL base do app para links enviados por e-mail.
 * Em produção, APP_URL é obrigatória: confiar no header Host permitiria que alguém
 * forjasse o domínio do link de redefinição de senha (password reset poisoning).
 * Em desenvolvimento, usa APP_URL se houver; senão, o endereço da requisição.
 */
export async function getAppUrl(): Promise<string> {
  const configured = process.env.APP_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("APP_URL precisa estar definida em produção (ex.: https://seu-dominio.com.br).");
  }
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  return `http://${host}`;
}
