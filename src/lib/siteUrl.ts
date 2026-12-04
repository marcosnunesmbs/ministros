import "server-only";
import { headers } from "next/headers";

/**
 * URL base para metadados (canonical, Open Graph). Usa APP_URL; sem ela, deduz da requisição.
 * Diferente de getAppUrl (links de e-mail), nunca lança erro: metadados não são sensíveis.
 */
export async function getSiteUrl(): Promise<URL> {
  const configured = process.env.APP_URL?.trim();
  if (configured) return new URL(configured);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");
  return new URL(`${proto}://${host}`);
}
