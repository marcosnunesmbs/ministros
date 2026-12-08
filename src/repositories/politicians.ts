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
  // Cada palavra digitada casa com o início de alguma palavra do nome, em qualquer ordem
  // (ex.: "alck" encontra "Geraldo Alckmin"; "lula silva" encontra "Luiz Inácio Lula da Silva").
  const lookaheads = q.split(" ").map((t) => `(?=.*(^|\\s)${escapeRegex(t)})`);
  const re = new RegExp(`^${lookaheads.join("")}`);
  // Nomes de figuras mescladas continuam encontrando a figura unificada.
  return { $or: [{ normalizedName: re }, { aliases: re }] };
}

export async function searchPoliticians(
  query: string,
  limit = 20,
  uf?: string,
  party?: string,
): Promise<PoliticianDoc[]> {
  const filter: Filter<PoliticianDoc> = { ...nameFilter(query), ...(uf ? { uf } : {}), ...(party ? { party } : {}) };
  return (await politicians()).find(filter).sort({ normalizedName: 1 }).limit(limit).toArray();
}

/** Quais destes nomes normalizados já existem no catálogo. */
export async function existingNormalizedNames(names: string[]): Promise<Set<string>> {
  if (names.length === 0) return new Set();
  const docs = await (await politicians())
    .find({ normalizedName: { $in: names } }, { projection: { normalizedName: 1 } })
    .toArray();
  return new Set(docs.map((d) => d.normalizedName));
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
  /** Só na importação de dados abertos (Câmara/Senado). */
  office?: string;
  externalRef?: string;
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
  const existing = await col.findOne({ $or: [{ normalizedName }, { aliases: normalizedName }] });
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
  if (input.office) doc.office = input.office;
  if (input.externalRef) doc.externalRef = input.externalRef;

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

/** Campos que o admin pode filtrar por "está faltando". */
export const MISSING_FIELDS = ["photoUrl", "party", "uf"] as const;
export type MissingField = (typeof MISSING_FIELDS)[number];

/** Ausente, nulo ou vazio. */
const missingFilter = (field: MissingField): Filter<PoliticianDoc> => ({ [field]: { $in: [null, ""] } });

/** Quantas figuras estão sem cada um dos campos (no catálogo inteiro). */
export async function countMissingFields(): Promise<Record<MissingField, number>> {
  const col = await politicians();
  const counts = await Promise.all(MISSING_FIELDS.map((f) => col.countDocuments(missingFilter(f))));
  return Object.fromEntries(MISSING_FIELDS.map((f, i) => [f, counts[i]])) as Record<MissingField, number>;
}

export interface AdminListOptions {
  query?: string;
  source?: PoliticianSource;
  missing?: MissingField;
  page?: number;
  pageSize?: number;
}

export async function listPoliticiansForAdmin({
  query = "",
  source,
  missing,
  page = 1,
  pageSize = 50,
}: AdminListOptions): Promise<{ items: PoliticianDoc[]; total: number }> {
  const col = await politicians();
  const filter: Filter<PoliticianDoc> = {
    ...nameFilter(query),
    ...(source ? { source } : {}),
    ...(missing ? missingFilter(missing) : {}),
  };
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

export interface MergeReport {
  /** Figuras removidas (absorvidas pela unificada). */
  merged: number;
  /** Times em que alguma escalação foi trocada para a figura unificada. */
  teamsUpdated: number;
  /** Escalações removidas porque o time ficaria com a mesma pessoa em dois ministérios. */
  picksDropped: number;
}

/**
 * Troca, em todos os times, as figuras `sourceIds` pela `targetId`. Um time só pode ter a pessoa
 * em um ministério: se já tinha a unificada, as duplicadas saem; se tinha duas duplicadas, fica a
 * do primeiro ministério na ordem do catálogo.
 */
async function repointTeams(targetId: ObjectId, sourceIds: ObjectId[], ministryOrder: Map<string, number>) {
  const col = (await getDb()).collection<TeamDoc>("teams");
  const usesSource = {
    $expr: {
      $gt: [
        { $size: { $setIntersection: [sourceIds, { $map: { input: { $objectToArray: "$picks" }, in: "$$this.v" } }] } },
        0,
      ],
    },
  };
  const isSource = (id: ObjectId) => sourceIds.some((s) => s.equals(id));
  const rank = (slug: string) => ministryOrder.get(slug) ?? Number.MAX_SAFE_INTEGER;

  let teamsUpdated = 0;
  let picksDropped = 0;
  const ops = [];
  for (const team of await col.find(usesSource, { projection: { picks: 1 } }).toArray()) {
    const entries = Object.entries(team.picks);
    const hasTarget = entries.some(([, id]) => id.equals(targetId));
    const sourceSlots = entries.filter(([, id]) => isSource(id)).map(([slug]) => slug);
    const keep = hasTarget ? null : sourceSlots.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))[0];

    const picks: Record<string, ObjectId> = {};
    for (const [slug, id] of entries) {
      if (!isSource(id)) picks[slug] = id;
      else if (slug === keep) picks[slug] = targetId;
      else picksDropped++;
    }
    ops.push({ updateOne: { filter: { _id: team._id }, update: { $set: { picks, updatedAt: new Date() } } } });
    teamsUpdated++;
  }
  if (ops.length) await col.bulkWrite(ops, { ordered: false });
  return { teamsUpdated, picksDropped };
}

/**
 * Mescla figuras cadastradas em duplicidade: a `targetId` passa a ser a única, herda os dados que
 * lhe faltam (partido, UF, foto, cargo, vínculo com dados abertos) e guarda os nomes das outras
 * como apelidos, para que busca, sugestões e seed não recriem a duplicata.
 */
export async function mergePoliticians(
  targetId: ObjectId,
  sourceIds: ObjectId[],
  ministryOrder: Map<string, number>,
): Promise<{ ok: true; report: MergeReport } | { ok: false; error: string }> {
  const col = await politicians();
  const ids = sourceIds.filter((id) => !id.equals(targetId));
  if (ids.length === 0) return { ok: false, error: "Escolha ao menos uma figura diferente para mesclar." };

  const [target, sources] = await Promise.all([col.findOne({ _id: targetId }), col.find({ _id: { $in: ids } }).toArray()]);
  if (!target) return { ok: false, error: "A figura que vai ficar não existe mais." };
  if (sources.length !== ids.length) return { ok: false, error: "Alguma das figuras escolhidas não existe mais. Recarregue a página." };

  const refs = new Set(sources.map((s) => s.externalRef).filter(Boolean));
  if (target.externalRef) refs.add(target.externalRef);
  if (refs.size > 1) {
    return {
      ok: false,
      error: "Essas figuras estão ligadas a parlamentares diferentes da Câmara/Senado, então não são a mesma pessoa.",
    };
  }

  // 1) Times passam a apontar para a figura unificada.
  const first = await repointTeams(targetId, ids, ministryOrder);

  // 2) A unificada herda o que lhe falta e guarda os nomes antigos.
  const set: Partial<PoliticianDoc> = { updatedAt: new Date() };
  for (const key of ["party", "uf", "photoUrl", "office", "externalRef"] as const) {
    if (!target[key]) {
      const value = sources.find((s) => s[key])?.[key];
      if (value) set[key] = value;
    }
  }
  const aliases = sources.flatMap((s) => [s.normalizedName, ...(s.aliases ?? [])]).filter((n) => n !== target.normalizedName);
  await col.updateOne({ _id: targetId }, { $set: set, ...(aliases.length ? { $addToSet: { aliases: { $each: aliases } } } : {}) });

  // 3) Remove as duplicadas e repassa os times de novo (pega quem escalou alguma delas nesse meio-tempo).
  const deleted = await col.deleteMany({ _id: { $in: ids } });
  const second = await repointTeams(targetId, ids, ministryOrder);

  return {
    ok: true,
    report: {
      merged: deleted.deletedCount,
      teamsUpdated: first.teamsUpdated + second.teamsUpdated,
      picksDropped: first.picksDropped + second.picksDropped,
    },
  };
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

export interface PoliticianRankingEntry {
  politician: PoliticianDoc;
  /** Em quantos times a figura foi escalada (uma vez por time, no máximo). */
  total: number;
  /** Ministérios em que foi escalada, do mais escolhido para o menos. */
  byMinistry: { slug: string; count: number }[];
}

/**
 * Ranking por figura: todas as figuras do catálogo (inclusive sem votos), com o total de times
 * que a escalaram e a distribuição por ministério. Ordena por total e, no empate, por nome.
 */
export async function getPoliticianRanking(): Promise<{ teamCount: number; entries: PoliticianRankingEntry[] }> {
  const db = await getDb();
  const teamsCol = db.collection<TeamDoc>("teams");
  const [teamCount, rows, all] = await Promise.all([
    teamsCol.countDocuments({}),
    teamsCol
      .aggregate<{ _id: ObjectId; total: number; byMinistry: { slug: string; count: number }[] }>([
        { $project: { p: { $objectToArray: "$picks" } } },
        { $unwind: "$p" },
        { $group: { _id: { pol: "$p.v", m: "$p.k" }, count: { $sum: 1 } } },
        { $sort: { count: -1, "_id.m": 1 } },
        { $group: { _id: "$_id.pol", total: { $sum: "$count" }, byMinistry: { $push: { slug: "$_id.m", count: "$count" } } } },
      ])
      .toArray(),
    (await politicians()).find({}).toArray(),
  ]);

  const votes = new Map(rows.map((r) => [r._id.toHexString(), r]));
  const entries = all.map((politician) => {
    const v = votes.get(politician._id.toHexString());
    return { politician, total: v?.total ?? 0, byMinistry: v?.byMinistry ?? [] };
  });
  entries.sort((a, b) => b.total - a.total || a.politician.name.localeCompare(b.politician.name, "pt-BR"));
  return { teamCount, entries };
}
