import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { getDb, isDuplicateKeyError } from "@/lib/db";
import { cleanDisplayName, escapeRegex, normalizeName } from "@/lib/normalize";
import type { PoliticianDoc, PoliticianSource, TeamDoc } from "@/lib/types";

async function politicians() {
  return (await getDb()).collection<PoliticianDoc>("politicians");
}

function nameFilter(query: string): Filter<PoliticianDoc> {
  const q = normalizeName(query);
  if (!q) return {};
  // Casa por início de qualquer palavra do nome (ex.: "alck" encontra "Geraldo Alckmin").
  return { normalizedName: new RegExp(`(^|\\s)${escapeRegex(q)}`) };
}

export async function searchPoliticians(query: string, limit = 20): Promise<PoliticianDoc[]> {
  return (await politicians()).find(nameFilter(query)).sort({ normalizedName: 1 }).limit(limit).toArray();
}

export async function getPoliticianById(id: string): Promise<PoliticianDoc | null> {
  if (!ObjectId.isValid(id)) return null;
  return (await politicians()).findOne({ _id: new ObjectId(id) });
}

export async function getPoliticiansByIds(ids: ObjectId[]): Promise<Map<string, PoliticianDoc>> {
  if (ids.length === 0) return new Map();
  const docs = await (await politicians()).find({ _id: { $in: ids } }).toArray();
  return new Map(docs.map((d) => [d._id.toHexString(), d]));
}

export interface PoliticianFields {
  name: string;
  party?: string;
  uf?: string;
  photoUrl?: string;
}

/**
 * Cria uma figura política. Se já existir alguém com o mesmo nome normalizado
 * (ignorando acentos/maiúsculas), retorna o existente com `created: false`.
 */
export async function createOrGetPolitician(
  input: PoliticianFields,
  createdBy: ObjectId,
  source: PoliticianSource = "user",
): Promise<{ politician: PoliticianDoc; created: boolean }> {
  const col = await politicians();
  const normalizedName = normalizeName(input.name);
  const existing = await col.findOne({ normalizedName });
  if (existing) return { politician: existing, created: false };

  const doc: PoliticianDoc = {
    _id: new ObjectId(),
    name: cleanDisplayName(input.name),
    normalizedName,
    source,
    createdBy,
    createdAt: new Date(),
  };
  if (input.party) doc.party = input.party;
  if (input.uf) doc.uf = input.uf;
  if (input.photoUrl) doc.photoUrl = input.photoUrl;

  try {
    await col.insertOne(doc);
    return { politician: doc, created: true };
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      const found = await col.findOne({ normalizedName });
      if (found) return { politician: found, created: false };
    }
    throw err;
  }
}

// ---------- Admin ----------

export interface AdminListOptions {
  query?: string;
  source?: PoliticianSource;
  page?: number;
  pageSize?: number;
}

export async function listPoliticiansForAdmin({
  query = "",
  source,
  page = 1,
  pageSize = 50,
}: AdminListOptions): Promise<{ items: PoliticianDoc[]; total: number }> {
  const col = await politicians();
  const filter: Filter<PoliticianDoc> = { ...nameFilter(query), ...(source ? { source } : {}) };
  const [items, total] = await Promise.all([
    col
      .find(filter)
      .sort({ normalizedName: 1 })
      .skip((Math.max(page, 1) - 1) * pageSize)
      .limit(pageSize)
      .toArray(),
    col.countDocuments(filter),
  ]);
  return { items, total };
}

export type UpdateResult = { ok: true } | { ok: false; error: string };

/** Atualiza todos os campos editáveis. Campos opcionais vazios são removidos. */
export async function updatePolitician(id: ObjectId, input: PoliticianFields): Promise<UpdateResult> {
  const col = await politicians();
  const set: Partial<PoliticianDoc> = {
    name: cleanDisplayName(input.name),
    normalizedName: normalizeName(input.name),
    updatedAt: new Date(),
  };
  const unset: Record<string, ""> = {};
  for (const key of ["party", "uf", "photoUrl"] as const) {
    if (input[key]) set[key] = input[key];
    else unset[key] = "";
  }
  try {
    const res = await col.updateOne(
      { _id: id },
      Object.keys(unset).length ? { $set: set, $unset: unset } : { $set: set },
    );
    if (res.matchedCount === 0) return { ok: false, error: "Figura política não encontrada." };
    return { ok: true };
  } catch (err) {
    if (isDuplicateKeyError(err)) return { ok: false, error: "Já existe alguém cadastrado com esse nome." };
    throw err;
  }
}

/** Exclui a figura política e a remove de todos os times em que estava escalada. */
export async function deletePolitician(id: ObjectId): Promise<{ deleted: boolean; teamsAffected: number }> {
  const db = await getDb();
  const usesId = { $expr: { $in: [id, { $map: { input: { $objectToArray: "$picks" }, in: "$$this.v" } }] } };
  const teams = await db.collection<TeamDoc>("teams").updateMany(usesId, [
    {
      $set: {
        picks: {
          $arrayToObject: {
            $filter: { input: { $objectToArray: "$picks" }, cond: { $ne: ["$$this.v", id] } },
          },
        },
      },
    },
  ]);
  const res = await db.collection<PoliticianDoc>("politicians").deleteOne({ _id: id });
  return { deleted: res.deletedCount === 1, teamsAffected: teams.modifiedCount };
}

/** Quantos times escalaram cada figura política (só para os ids pedidos). */
export async function countUsage(ids: ObjectId[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const rows = await (await getDb())
    .collection<TeamDoc>("teams")
    .aggregate<{ _id: ObjectId; count: number }>([
      { $project: { p: { $objectToArray: "$picks" } } },
      { $unwind: "$p" },
      { $match: { "p.v": { $in: ids } } },
      { $group: { _id: "$p.v", count: { $sum: 1 } } },
    ])
    .toArray();
  return new Map(rows.map((r) => [r._id.toHexString(), r.count]));
}

export interface PoliticianStats {
  /** Em quantos times (pessoas) a figura foi escalada, em qualquer ministério. */
  totalTeams: number;
  /** Quantos times existem no total (base para o percentual). */
  teamCount: number;
  /** Ministérios em que foi escalada, do mais para o menos escolhido. */
  byMinistry: { slug: string; count: number }[];
}

/** Estatística pública de uma figura política: por quantos foi escolhida e em quais ministérios. */
export async function getPoliticianStats(id: ObjectId): Promise<PoliticianStats> {
  const col = (await getDb()).collection<TeamDoc>("teams");
  const [teamCount, rows] = await Promise.all([
    col.countDocuments({}),
    col
      .aggregate<{ _id: string; count: number }>([
        { $project: { p: { $objectToArray: "$picks" } } },
        { $unwind: "$p" },
        { $match: { "p.v": id } },
        { $group: { _id: "$p.k", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ])
      .toArray(),
  ]);
  // Uma pessoa só pode estar em um ministério por time, então a soma = nº de times.
  const totalTeams = rows.reduce((a, r) => a + r.count, 0);
  return { totalTeams, teamCount, byMinistry: rows.map((r) => ({ slug: r._id, count: r.count })) };
}

/** Para cada figura pedida, o ministério em que ela foi mais escalada (empate: ordem alfabética do slug). */
export async function topMinistryByPolitician(ids: ObjectId[]): Promise<Map<string, { slug: string; count: number }>> {
  if (ids.length === 0) return new Map();
  const rows = await (await getDb())
    .collection<TeamDoc>("teams")
    .aggregate<{ _id: ObjectId; slug: string; count: number }>([
      { $project: { p: { $objectToArray: "$picks" } } },
      { $unwind: "$p" },
      { $match: { "p.v": { $in: ids } } },
      { $group: { _id: { v: "$p.v", k: "$p.k" }, count: { $sum: 1 } } },
      { $sort: { count: -1, "_id.k": 1 } },
      { $group: { _id: "$_id.v", slug: { $first: "$_id.k" }, count: { $first: "$count" } } },
    ])
    .toArray();
  return new Map(rows.map((r) => [r._id.toHexString(), { slug: r.slug, count: r.count }]));
}
