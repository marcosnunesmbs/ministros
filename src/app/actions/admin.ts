"use server";

import { ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/admin";
import { objectIdSchema, politicianInputSchema } from "@/lib/validation";
import {
  createOrGetPolitician,
  deletePolitician,
  updatePolitician,
} from "@/repositories/politicians";

export type AdminActionResult = { ok: true; message?: string } | { ok: false; error: string };

const NOT_ADMIN: AdminActionResult = { ok: false, error: "Acesso restrito a administradores." };

function readForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    party: String(formData.get("party") ?? ""),
    uf: String(formData.get("uf") ?? ""),
    photoUrl: String(formData.get("photoUrl") ?? ""),
  };
}

function revalidateAll() {
  revalidatePath("/admin");
  revalidatePath("/ranking");
}

export async function adminCreatePoliticianAction(
  _prev: AdminActionResult | null,
  formData: FormData,
): Promise<AdminActionResult> {
  const admin = await getAdminSession();
  if (!admin) return NOT_ADMIN;

  const parsed = politicianInputSchema.safeParse(readForm(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const { politician, created } = await createOrGetPolitician(parsed.data, new ObjectId(admin.userId), "admin");
  if (!created) return { ok: false, error: `“${politician.name}” já está cadastrado.` };

  revalidateAll();
  return { ok: true, message: `“${politician.name}” cadastrado.` };
}

export async function adminUpdatePoliticianAction(id: string, formData: FormData): Promise<AdminActionResult> {
  if (!(await getAdminSession())) return NOT_ADMIN;
  if (!objectIdSchema.safeParse(id).success) return { ok: false, error: "ID inválido." };

  const parsed = politicianInputSchema.safeParse(readForm(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const res = await updatePolitician(new ObjectId(id), parsed.data);
  if (!res.ok) return res;
  revalidateAll();
  return { ok: true };
}

export async function adminDeletePoliticianAction(id: string): Promise<AdminActionResult> {
  if (!(await getAdminSession())) return NOT_ADMIN;
  if (!objectIdSchema.safeParse(id).success) return { ok: false, error: "ID inválido." };

  const res = await deletePolitician(new ObjectId(id));
  if (!res.deleted) return { ok: false, error: "Figura política não encontrada." };
  revalidateAll();
  return {
    ok: true,
    message: res.teamsAffected ? `Removido também de ${res.teamsAffected} time(s).` : undefined,
  };
}
