"use server";

import { ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/currentUser";
import { rateLimit } from "@/lib/rateLimit";
import { toPoliticianDTO, type PoliticianDTO } from "@/lib/types";
import { objectIdSchema, searchSchema, suggestPoliticianSchema } from "@/lib/validation";
import { isMinistrySlug } from "@/data/ministries";
import {
  createOrGetPolitician,
  getPoliticianById,
  searchPoliticians,
} from "@/repositories/politicians";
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
  if (result.ok) revalidatePath("/ranking");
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
  revalidatePath("/ranking");
  return { ok: true, data: toPoliticianDTO(pol) };
}
