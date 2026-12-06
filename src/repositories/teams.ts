import "server-only";
import { ObjectId } from "mongodb";
import { nanoid } from "nanoid";
import { getDb } from "@/lib/db";
import type { TeamDoc } from "@/lib/types";
import { getPoliticiansByIds } from "./politicians";
import type { PoliticianDoc } from "@/lib/types";

async function teams() {
  return (await getDb()).collection<TeamDoc>("teams");
}

export async function getTeamByUserId(userId: ObjectId): Promise<TeamDoc | null> {
  return (await teams()).findOne({ userId });
}

export async function getTeamByShareId(shareId: string): Promise<TeamDoc | null> {
  return (await teams()).findOne({ shareId, isPublic: true });
}

export async function getOrCreateTeam(userId: ObjectId): Promise<TeamDoc> {
  const now = new Date();
  const result = await (await teams()).findOneAndUpdate(
    { userId },
    {
      $setOnInsert: {
        _id: new ObjectId(),
        userId,
        shareId: nanoid(10),
        isPublic: true,
        picks: {},
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  if (!result) throw new Error("Falha ao criar o time");
  return result;
}

export type SetPickResult =
  | { ok: true }
  | { ok: false; error: string };

/** Define (ou remove, com politicianId null) a escolha de um ministério. */
export async function setPick(
  userId: ObjectId,
  ministrySlug: string,
  politicianId: ObjectId | null,
): Promise<SetPickResult> {
  const team = await getOrCreateTeam(userId);

  if (politicianId) {
    const usedElsewhere = Object.entries(team.picks).find(
      ([slug, id]) => slug !== ministrySlug && id.equals(politicianId),
    );
    if (usedElsewhere) {
      return { ok: false, error: "Essa pessoa já está em outro ministério do seu time." };
    }
  }

  const update = politicianId
    ? { $set: { [`picks.${ministrySlug}`]: politicianId, updatedAt: new Date() } }
    : { $unset: { [`picks.${ministrySlug}`]: "" as const }, $set: { updatedAt: new Date() } };

  await (await teams()).updateOne({ _id: team._id }, update);
  return { ok: true };
}

/** Resolve as escolhas de um time para documentos de políticos. */
export async function resolvePicks(team: TeamDoc): Promise<Record<string, PoliticianDoc>> {
  const ids = Object.values(team.picks);
  const map = await getPoliticiansByIds(ids);
  const resolved: Record<string, PoliticianDoc> = {};
  for (const [slug, id] of Object.entries(team.picks)) {
    const p = map.get(id.toHexString());
    if (p) resolved[slug] = p;
  }
  return resolved;
}

export interface RankingEntry {
  politician: PoliticianDoc;
  count: number;
}

export interface MinistryRanking {
  ministrySlug: string;
  total: number;
  /** Quantas figuras diferentes foram escaladas para o ministério. */
  distinct: number;
  top: RankingEntry[];
}

/** Ranking completo (todas as figuras) de um único ministério. */
export async function getMinistryRanking(ministrySlug: string): Promise<MinistryRanking | null> {
  const { byMinistry } = await getRanking(null, ministrySlug);
  return byMinistry[0] ?? null;
}

export async function getRanking(
  /** `null` = sem limite (todas as figuras). */
  topN: number | null = 3,
  ministrySlug?: string,
): Promise<{ teamCount: number; byMinistry: MinistryRanking[] }> {
  const col = await teams();
  const teamCount = await col.countDocuments({});

  const rows = await col
    .aggregate<{ _id: string; total: number; distinct: number; top: { pol: ObjectId; count: number }[] }>([
      { $project: { p: { $objectToArray: "$picks" } } },
      { $unwind: "$p" },
      ...(ministrySlug ? [{ $match: { "p.k": ministrySlug } }] : []),
      { $group: { _id: { m: "$p.k", pol: "$p.v" }, count: { $sum: 1 } } },
      { $sort: { count: -1, "_id.pol": 1 } },
      {
        $group: {
          _id: "$_id.m",
          total: { $sum: "$count" },
          top: { $push: { pol: "$_id.pol", count: "$count" } },
        },
      },
      {
        $project: {
          total: 1,
          distinct: { $size: "$top" },
          top: topN === null ? 1 : { $slice: ["$top", topN] },
        },
      },
    ])
    .toArray();

  const politicianMap = await getPoliticiansByIds(rows.flatMap((r) => r.top.map((t) => t.pol)));

  const byMinistry: MinistryRanking[] = rows.map((r) => ({
    ministrySlug: r._id,
    total: r.total,
    distinct: r.distinct,
    top: r.top
      .map((t) => ({ politician: politicianMap.get(t.pol.toHexString()), count: t.count }))
      .filter((e): e is RankingEntry => !!e.politician),
  }));

  return { teamCount, byMinistry };
}
