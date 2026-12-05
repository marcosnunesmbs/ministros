import "server-only";
import type { AnyBulkWriteOperation } from "mongodb";
import { getDb } from "@/lib/db";
import type { Parliamentarian } from "@/lib/parliament";
import type { PoliticianDoc } from "@/lib/types";

export interface SyncReport {
  /** Figuras do catálogo comparadas com a Câmara/Senado. */
  checked: number;
  /** Tiveram partido, UF, foto ou cargo alterados. */
  updated: number;
  /** Já estavam no catálogo (pelo nome) e foram ligadas ao parlamentar agora. */
  linked: number;
  /** Tinham cargo de parlamentar e não estão mais em exercício (cargo removido). */
  leftOffice: number;
}

/** Foto que veio dos dados abertos (pode ser trocada); fotos colocadas à mão pelo admin são mantidas. */
function isOfficialPhoto(url?: string): boolean {
  return !url || /(^https?:\/\/)?([a-z0-9-]+\.)*(camara|senado)\.leg\.br\//i.test(url);
}

/**
 * Atualiza o catálogo com os dados atuais da Câmara e do Senado:
 * - quem tem `externalRef` recebe partido, UF, cargo e foto oficiais atuais;
 * - quem ainda não tem, mas tem exatamente o mesmo nome de um parlamentar, passa a ser ligado a ele;
 * - quem tinha cargo de parlamentar e saiu da lista perde o cargo (continua no catálogo e nos times).
 * Nome não é alterado (é a chave de unicidade do catálogo e pode ter sido ajustado pelo admin).
 */
export async function syncPoliticiansWithParliament(list: Parliamentarian[]): Promise<SyncReport> {
  const col = (await getDb()).collection<PoliticianDoc>("politicians");
  const byRef = new Map(list.map((p) => [p.ref, p]));
  // Homônimos na lista ficam de fora da ligação por nome (ambíguo).
  const nameCount = new Map<string, number>();
  for (const p of list) nameCount.set(p.normalizedName, (nameCount.get(p.normalizedName) ?? 0) + 1);
  const byName = new Map(list.filter((p) => nameCount.get(p.normalizedName) === 1).map((p) => [p.normalizedName, p]));

  const docs = await col
    .find({ $or: [{ externalRef: { $exists: true } }, { normalizedName: { $in: [...byName.keys()] } }] })
    .toArray();

  const report: SyncReport = { checked: docs.length, updated: 0, linked: 0, leftOffice: 0 };
  const ops: AnyBulkWriteOperation<PoliticianDoc>[] = [];
  const now = new Date();

  for (const doc of docs) {
    const match = doc.externalRef ? byRef.get(doc.externalRef) : byName.get(doc.normalizedName);

    if (!match) {
      if (doc.externalRef && doc.office) {
        ops.push({ updateOne: { filter: { _id: doc._id }, update: { $unset: { office: "" }, $set: { updatedAt: now } } } });
        report.leftOffice++;
      }
      continue;
    }

    const set: Partial<PoliticianDoc> = {};
    const unset: Record<string, ""> = {};
    const field = <K extends "party" | "uf" | "office" | "photoUrl" | "externalRef">(k: K, v: string | undefined) => {
      if (v === undefined) {
        if (doc[k] !== undefined) unset[k] = "";
      } else if (doc[k] !== v) set[k] = v;
    };
    field("party", match.party); // sem partido (ex.: "S/Partido") remove a legenda
    if (match.uf) field("uf", match.uf);
    field("office", match.office);
    field("externalRef", match.ref);
    if (match.photoUrl && isOfficialPhoto(doc.photoUrl)) field("photoUrl", match.photoUrl);

    if (Object.keys(set).length || Object.keys(unset).length) {
      ops.push({
        updateOne: {
          filter: { _id: doc._id },
          update: { $set: { ...set, updatedAt: now }, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
        },
      });
      if (!doc.externalRef) report.linked++;
      else report.updated++;
    }
  }

  if (ops.length) await col.bulkWrite(ops, { ordered: false });
  return report;
}
