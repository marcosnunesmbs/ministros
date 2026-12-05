"use server";

import { ObjectId } from "mongodb";
import { headers } from "next/headers";
import { MINISTRIES } from "@/data/ministries";
import { rateLimit } from "@/lib/rateLimit";
import { toPoliticianDTO, type PoliticianDTO } from "@/lib/types";
import { objectIdSchema } from "@/lib/validation";
import { getPoliticianById, getPoliticianStats } from "@/repositories/politicians";

export interface PoliticianDetails {
  politician: PoliticianDTO;
  totalTeams: number;
  teamCount: number;
  byMinistry: { slug: string; name: string; count: number }[];
}

const NAMES = new Map(MINISTRIES.map((m) => [m.slug, m.name]));

/** Dados públicos do modal de uma figura política (mesmas informações que o ranking já expõe). */
export async function getPoliticianDetailsAction(
  id: string,
): Promise<{ ok: true; data: PoliticianDetails } | { ok: false; error: string }> {
  const parsed = objectIdSchema.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Figura não encontrada." };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`pol-stats:${ip}`, 60, 60_000)) {
    return { ok: false, error: "Muitas consultas seguidas. Tente de novo em instantes." };
  }

  const doc = await getPoliticianById(parsed.data);
  if (!doc) return { ok: false, error: "Figura não encontrada." };
  const stats = await getPoliticianStats(new ObjectId(parsed.data));
  return {
    ok: true,
    data: {
      politician: toPoliticianDTO(doc),
      totalTeams: stats.totalTeams,
      teamCount: stats.teamCount,
      byMinistry: stats.byMinistry
        .filter((m) => NAMES.has(m.slug))
        .map((m) => ({ slug: m.slug, name: NAMES.get(m.slug)!, count: m.count })),
    },
  };
}
