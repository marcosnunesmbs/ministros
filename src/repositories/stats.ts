import "server-only";
import type { ObjectId } from "mongodb";
import { getDb } from "@/lib/db";
import { MINISTRIES } from "@/data/ministries";
import type { PoliticianDoc, PoliticianSource } from "@/lib/types";

const TZ = "America/Sao_Paulo";
const DAY = 24 * 3600 * 1000;

export interface DashboardStats {
  users: { total: number; new7d: number; new30d: number; active7d: number; blocked: number; withName: number };
  teams: { started: number; halfway: number; complete: number; avgPicks: number; totalPicks: number };
  /** Quantos times caem em cada faixa de ministérios escalados. */
  completion: { label: string; count: number }[];
  /** Cadastros por dia (últimos 30 dias, fuso de Brasília), com zeros preenchidos. */
  signupsByDay: { date: string; count: number }[];
  politicians: { total: number; bySource: Record<PoliticianSource, number>; suggested30d: number };
  topPoliticians: { politician: Pick<PoliticianDoc, "_id" | "name" | "party" | "uf" | "photoUrl">; count: number }[];
  /** Quantos times escalaram alguém em cada ministério. */
  ministryFill: { slug: string; name: string; count: number }[];
  recentUsers: { _id: ObjectId; email: string; name?: string; createdAt: Date }[];
}

function dayKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const db = await getDb();
  const users = db.collection("users");
  const teams = db.collection("teams");
  const politicians = db.collection("politicians");
  const now = Date.now();
  const since7 = new Date(now - 7 * DAY);
  const since30 = new Date(now - 30 * DAY);

  const [
    total,
    new7d,
    new30d,
    active7d,
    blocked,
    withName,
    teamAgg,
    signups,
    sourceAgg,
    suggested30d,
    topAgg,
    fillAgg,
    recentUsers,
  ] = await Promise.all([
    users.countDocuments({}),
    users.countDocuments({ createdAt: { $gte: since7 } }),
    users.countDocuments({ createdAt: { $gte: since30 } }),
    users.countDocuments({ lastLoginAt: { $gte: since7 } }),
    users.countDocuments({ blockedAt: { $exists: true } }),
    users.countDocuments({ name: { $exists: true } }),
    teams
      .aggregate<{ n: number }>([{ $project: { n: { $size: { $objectToArray: "$picks" } } } }])
      .toArray(),
    users
      .aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: new Date(now - 31 * DAY) } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } }, count: { $sum: 1 } } },
      ])
      .toArray(),
    politicians.aggregate<{ _id: PoliticianSource; count: number }>([{ $group: { _id: "$source", count: { $sum: 1 } } }]).toArray(),
    politicians.countDocuments({ source: "user", createdAt: { $gte: since30 } }),
    teams
      .aggregate<{ _id: ObjectId; count: number; pol: PoliticianDoc[] }>([
        { $project: { p: { $objectToArray: "$picks" } } },
        { $unwind: "$p" },
        { $group: { _id: "$p.v", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 10 },
        { $lookup: { from: "politicians", localField: "_id", foreignField: "_id", as: "pol" } },
      ])
      .toArray(),
    teams
      .aggregate<{ _id: string; count: number }>([
        { $project: { p: { $objectToArray: "$picks" } } },
        { $unwind: "$p" },
        { $group: { _id: "$p.k", count: { $sum: 1 } } },
      ])
      .toArray(),
    users
      .find({}, { projection: { email: 1, name: 1, createdAt: 1 } })
      .sort({ createdAt: -1 })
      .limit(6)
      .toArray() as Promise<DashboardStats["recentUsers"]>,
  ]);

  // Times: só contam os que têm ao menos uma escolha.
  const sizes = teamAgg.map((t) => t.n).filter((n) => n > 0);
  const totalPicks = sizes.reduce((a, b) => a + b, 0);
  const full = MINISTRIES.length;
  const buckets: { label: string; min: number; max: number }[] = [
    { label: "1–9", min: 1, max: 9 },
    { label: "10–19", min: 10, max: 19 },
    { label: "20–29", min: 20, max: 29 },
    { label: `30–${full - 1}`, min: 30, max: full - 1 },
    { label: `${full} (completo)`, min: full, max: full },
  ];

  const signupMap = new Map(signups.map((s) => [s._id, s.count]));
  const signupsByDay = Array.from({ length: 30 }, (_, i) => {
    const date = dayKey(new Date(now - (29 - i) * DAY));
    return { date, count: signupMap.get(date) ?? 0 };
  });

  const bySource: Record<PoliticianSource, number> = { seed: 0, admin: 0, user: 0 };
  for (const s of sourceAgg) if (s._id in bySource) bySource[s._id] = s.count;

  const fillMap = new Map(fillAgg.map((f) => [f._id, f.count]));

  return {
    users: { total, new7d, new30d, active7d, blocked, withName },
    teams: {
      started: sizes.length,
      halfway: sizes.filter((n) => n >= Math.ceil(full / 2)).length,
      complete: sizes.filter((n) => n >= full).length,
      avgPicks: sizes.length ? totalPicks / sizes.length : 0,
      totalPicks,
    },
    completion: buckets.map((b) => ({ label: b.label, count: sizes.filter((n) => n >= b.min && n <= b.max).length })),
    signupsByDay,
    politicians: {
      total: bySource.seed + bySource.admin + bySource.user,
      bySource,
      suggested30d,
    },
    topPoliticians: topAgg
      .filter((t) => t.pol[0])
      .map((t) => {
        const p = t.pol[0];
        return { politician: { _id: p._id, name: p.name, party: p.party, uf: p.uf, photoUrl: p.photoUrl }, count: t.count };
      }),
    ministryFill: MINISTRIES.map((m) => ({ slug: m.slug, name: m.name, count: fillMap.get(m.slug) ?? 0 })).sort(
      (a, b) => b.count - a.count,
    ),
    recentUsers,
  };
}
