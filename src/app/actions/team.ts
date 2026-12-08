"use server";

import { ObjectId } from "mongodb";
import { track } from "@/lib/metrics";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/currentUser";
import { rateLimit } from "@/lib/rateLimit";
import { toPoliticianDTO, type PoliticianDTO } from "@/lib/types";
import { objectIdSchema, searchSchema, suggestPoliticianSchema } from "@/lib/validation";
import { isMinistrySlug } from "@/data/ministries";
import {
  createOrGetPolitician,
  existingNormalizedNames,
  getPoliticianById,
  searchPoliticians,
} from "@/repositories/politicians";
import { getParliamentarian, searchParliament } from "@/lib/parliament";
import { UFS } from "@/data/ufs";
import { findParty } from "@/data/parties";
import { setPick } from "@/repositories/teams";

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string };

async function requireUserId(): Promise<ObjectId | null> {
  return (await getCurrentUser()).user?.id ?? null;
}

export async function searchPoliticiansAction(query: string): Promise<PoliticianDTO[]> {
  if (!(await requireUserId())) return [];
  const parsed = searchSchema.safeParse(query);
  if (!parsed.success) return [];
  const docs = await searchPoliticians(parsed.data, 20);
  return docs.map(toPoliticianDTO);
}

export async function savePickAction(
  ministrySlug: string,
  politicianId: string | null,
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, error: "Sessão expirada. Faça login novamente." };
  if (!isMinistrySlug(ministrySlug)) return { ok: false, error: "Ministério inválido." };

  let polId: ObjectId | null = null;
  if (politicianId !== null) {
    if (!objectIdSchema.safeParse(politicianId).success) return { ok: false, error: "Escolha inválida." };
    const pol = await getPoliticianById(politicianId);
    if (!pol) return { ok: false, error: "Figura política não encontrada." };
    polId = pol._id;
  }

  const result = await setPick(userId, ministrySlug, polId);
  if (result.ok) {
    track.pick(polId ? "set" : "clear");
    revalidatePath("/ranking");
  }
  return result;
}

export async function suggestPoliticianAction(
  ministrySlug: string,
  input: { name: string; party?: string; uf?: string; photoUrl?: string },
): Promise<ActionResult<PoliticianDTO>> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, error: "Sessão expirada. Faça login novamente." };
  if (!isMinistrySlug(ministrySlug)) return { ok: false, error: "Ministério inválido." };

  const parsed = suggestPoliticianSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  if (!rateLimit(`suggest:${userId.toHexString()}`, 30, 60 * 60 * 1000)) {
    return { ok: false, error: "Você sugeriu muitos nomes. Tente mais tarde." };
  }

  const { politician: pol } = await createOrGetPolitician(parsed.data, userId, "user");
  const result = await setPick(userId, ministrySlug, pol._id);
  if (!result.ok) return result;
  track.pick("set");
  track.suggestion();
  revalidatePath("/ranking");
  return { ok: true, data: toPoliticianDTO(pol) };
}

// ---------- Busca geral (catálogo + Câmara + Senado) ----------

export interface DirectoryCandidate {
  /** "camara:<id>" | "senado:<codigo>" */
  ref: string;
  chamber: "camara" | "senado";
  name: string;
  party?: string;
  uf?: string;
  photoUrl?: string;
  office: string;
}

export interface DirectorySearchResult {
  catalog: PoliticianDTO[];
  /** Parlamentares em exercício que ainda não estão no catálogo. */
  parliament: DirectoryCandidate[];
  unavailable: ("camara" | "senado")[];
}

const EMPTY_DIRECTORY: DirectorySearchResult = { catalog: [], parliament: [], unavailable: [] };

/**
 * Busca no catálogo e entre deputados/senadores em exercício.
 * Basta um dos filtros: nome (2+ letras), UF ou partido; quando há mais de um, todos se aplicam.
 */
export async function searchDirectoryAction(
  query: string,
  uf = "",
  party = "",
): Promise<DirectorySearchResult> {
  const userId = await requireUserId();
  if (!userId) return EMPTY_DIRECTORY;
  const q = searchSchema.safeParse(query);
  if (!q.success) return EMPTY_DIRECTORY;
  const ufValue = uf && UFS.includes(uf) ? uf : undefined;
  const partyValue = party ? findParty(party)?.sigla : undefined;
  const text = q.data.trim();
  // Sem filtro nenhum não busca (a lista inteira não ajuda ninguém).
  if (!ufValue && !partyValue && text.length < 2) return EMPTY_DIRECTORY;
  if (!rateLimit(`directory:${userId.toHexString()}`, 120, 60 * 1000)) return EMPTY_DIRECTORY;

  // Só com filtros (sem nome), a lista pode ser grande (ex.: todos de um partido): limite maior.
  const limit = text.length >= 2 ? 30 : 150;
  const [docs, parliament] = await Promise.all([
    searchPoliticians(text, limit, ufValue, partyValue),
    searchParliament(text, ufValue, limit + 40, partyValue),
  ]);
  const known = await existingNormalizedNames(parliament.items.map((p) => p.normalizedName));
  return {
    catalog: docs.map(toPoliticianDTO),
    parliament: parliament.items
      .filter((p) => !known.has(p.normalizedName))
      .slice(0, limit)
      .map(({ ref, chamber, name, party, uf, photoUrl, office }) => ({ ref, chamber, name, party, uf, photoUrl, office })),
    unavailable: parliament.unavailable,
  };
}

/** Cadastra um parlamentar (dados oficiais, buscados de novo no servidor) e já escala no ministério. */
export async function addParliamentarianAction(
  ministrySlug: string,
  ref: string,
): Promise<ActionResult<PoliticianDTO>> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, error: "Sessão expirada. Faça login novamente." };
  if (!isMinistrySlug(ministrySlug)) return { ok: false, error: "Ministério inválido." };
  if (typeof ref !== "string" || !/^(camara|senado):\d{1,10}$/.test(ref)) return { ok: false, error: "Escolha inválida." };

  if (!rateLimit(`suggest:${userId.toHexString()}`, 30, 60 * 60 * 1000)) {
    return { ok: false, error: "Você sugeriu muitos nomes. Tente mais tarde." };
  }

  const p = await getParliamentarian(ref);
  if (!p) return { ok: false, error: "Não encontramos esse parlamentar nos dados abertos agora. Tente de novo." };

  const { politician: pol } = await createOrGetPolitician(
    { name: p.name, party: p.party, uf: p.uf, photoUrl: p.photoUrl, office: p.office, externalRef: p.ref },
    userId,
    "user",
  );
  const result = await setPick(userId, ministrySlug, pol._id);
  if (!result.ok) return result;
  track.pick("set");
  track.suggestion();
  revalidatePath("/ranking");
  return { ok: true, data: toPoliticianDTO(pol) };
}
