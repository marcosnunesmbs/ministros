import { createHash, timingSafeEqual } from "node:crypto";
import { metricsRegistry } from "@/lib/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const digest = (s: string) => createHash("sha256").update(s).digest();

/**
 * Métricas para o Prometheus/Alloy. Exige `Authorization: Bearer <METRICS_TOKEN>`.
 * Sem METRICS_TOKEN configurada, o endpoint não existe (404).
 */
export async function GET(req: Request) {
  const expected = process.env.METRICS_TOKEN?.trim();
  if (!expected) return new Response("Not found", { status: 404 });

  const auth = req.headers.get("authorization") ?? "";
  const given = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  // Compara os hashes (mesmo tamanho) em tempo constante.
  if (!given || !timingSafeEqual(digest(given), digest(expected))) {
    return new Response("Unauthorized", { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  }

  try {
    const registry = metricsRegistry();
    return new Response(await registry.metrics(), {
      headers: { "Content-Type": registry.contentType, "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[metrics] falha ao coletar:", err);
    return new Response("Erro ao coletar métricas", { status: 500 });
  }
}
