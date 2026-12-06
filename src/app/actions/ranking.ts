"use server";

import { headers } from "next/headers";
import { MINISTRIES } from "@/data/ministries";
import { rateLimit } from "@/lib/rateLimit";
import { toPoliticianDTO, type PoliticianDTO } from "@/lib/types";
import { getMinistryRanking, getRanking } from "@/repositories/teams";

export interface MinistryRankingFull {
  total: number;
  entries: { politician: PoliticianDTO; count: number }[];
}

const SLUGS = new Set(MINISTRIES.map((m) => m.slug));

/** Lista completa de figuras escaladas para um ministério (usada no modal "ver todos" do ranking). */
export async function getMinistryRankingAction(
  slug: string,
): Promise<{ ok: true; data: MinistryRankingFull } | { ok: false; error: string }> {
  if (typeof slug !== "string" || !SLUGS.has(slug)) return { ok: false, error: "Ministério não encontrado." };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`ranking-full:${ip}`, 30, 60_000)) {
    return { ok: false, error: "Muitas consultas seguidas. Tente de novo em instantes." };
  }

  const r = await getMinistryRanking(slug);
  return {
    ok: true,
    data: {
      total: r?.total ?? 0,
      entries: (r?.top ?? []).map((e) => ({ politician: toPoliticianDTO(e.politician), count: e.count })),
    },
  };
}

/** Os 3 mais escalados de um ministério — sugestões iniciais do seletor ao escalar alguém. */
export async function getMinistryTopPicksAction(slug: string): Promise<PoliticianDTO[]> {
  if (typeof slug !== "string" || !SLUGS.has(slug)) return [];

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`ranking-top:${ip}`, 120, 60_000)) return [];

  const { byMinistry } = await getRanking(3, slug);
  return (byMinistry[0]?.top ?? []).map((e) => toPoliticianDTO(e.politician));
}
