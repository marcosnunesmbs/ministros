"use server";

import { ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { getAdminSession, isAdminEmail } from "@/lib/admin";
import { z } from "zod";
import { toPoliticianDTO, type PoliticianDTO, type UserDoc } from "@/lib/types";
import { MINISTRIES } from "@/data/ministries";
import { sendPasswordResetEmail } from "@/lib/email";
import { getAppUrl } from "@/lib/url";
import { deliverWelcomeEmail } from "@/lib/welcome";
import { deliverTermsUpdateEmail } from "@/lib/termsNotice";
import { TERMS_VERSION } from "@/lib/legal";
import { RESET_TOKEN_TTL_MINUTES, createPasswordResetToken } from "@/repositories/passwordResets";
import {
  deleteUserCascade,
  getTermsStatus,
  getUserById,
  listUsersPendingTermsNotice,
  revokeUserSessions,
  setUserBlocked,
} from "@/repositories/users";
import { objectIdSchema, politicianInputSchema } from "@/lib/validation";
import {
  countUsage,
  createOrGetPolitician,
  deletePolitician,
  mergePoliticians,
  searchPoliticians,
  updatePolitician,
} from "@/repositories/politicians";
import { allParliamentarians, refreshParliament } from "@/lib/parliament";
import { syncPoliticiansWithParliament } from "@/repositories/parliamentSync";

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
  revalidatePath("/admin", "layout");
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

export type MergeCandidate = PoliticianDTO & { usage: number };

/** Busca figuras para mesclar em `targetId` (a própria fica de fora), com quantos times usam cada uma. */
export async function adminSearchMergeCandidatesAction(targetId: string, query: string): Promise<MergeCandidate[]> {
  if (!(await getAdminSession())) return [];
  const q = query.trim().slice(0, 80);
  if (q.length < 2 || !objectIdSchema.safeParse(targetId).success) return [];
  const docs = (await searchPoliticians(q, 11)).filter((d) => d._id.toHexString() !== targetId).slice(0, 10);
  const usage = await countUsage(docs.map((d) => d._id));
  return docs.map((d) => ({ ...toPoliticianDTO(d), usage: usage.get(d._id.toHexString()) ?? 0 }));
}

/** Mescla `sourceIds` em `targetId`: a alvo fica como única e os times passam a escalá-la. */
export async function adminMergePoliticiansAction(targetId: string, sourceIds: string[]): Promise<AdminActionResult> {
  if (!(await getAdminSession())) return NOT_ADMIN;
  const ids = z.array(objectIdSchema).min(1).max(20).safeParse(sourceIds);
  if (!objectIdSchema.safeParse(targetId).success || !ids.success) return { ok: false, error: "Seleção inválida." };

  const res = await mergePoliticians(
    new ObjectId(targetId),
    [...new Set(ids.data)].map((id) => new ObjectId(id)),
    new Map(MINISTRIES.map((m, i) => [m.slug, i])),
  );
  if (!res.ok) return res;
  revalidateAll();
  revalidatePath("/", "layout");

  const { merged, teamsUpdated, picksDropped } = res.report;
  const parts = [
    `${merged} ${merged === 1 ? "figura mesclada" : "figuras mescladas"}`,
    `${teamsUpdated} ${teamsUpdated === 1 ? "time atualizado" : "times atualizados"}`,
  ];
  if (picksDropped) {
    parts.push(
      `${picksDropped} ${picksDropped === 1 ? "escalação repetida removida" : "escalações repetidas removidas"} (o time já tinha a pessoa em outro ministério)`,
    );
  }
  return { ok: true, message: `${parts.join(", ")}.` };
}

// ---------- Usuários ----------

type Target = { ok: true; user: UserDoc } | { ok: false; result: AdminActionResult };
const fail = (error: string): Target => ({ ok: false, result: { ok: false, error } });

/** Confere admin, ID e alvo. Admins (ADMIN_EMAILS) e a própria conta não podem ser alterados por aqui. */
async function loadTargetUser(id: string): Promise<Target> {
  const admin = await getAdminSession();
  if (!admin) return { ok: false, result: NOT_ADMIN };
  if (!objectIdSchema.safeParse(id).success) return fail("ID inválido.");
  const user = await getUserById(new ObjectId(id));
  if (!user) return fail("Usuário não encontrado.");
  if (user._id.toHexString() === admin.userId) return fail("Você não pode fazer isso com a sua própria conta.");
  if (isAdminEmail(user.email)) return fail("Contas de administrador não podem ser alteradas aqui.");
  return { ok: true, user };
}

export async function adminSetUserBlockedAction(id: string, blocked: boolean): Promise<AdminActionResult> {
  const t = await loadTargetUser(id);
  if (!t.ok) return t.result;
  await setUserBlocked(t.user._id, blocked);
  revalidateAll();
  return { ok: true, message: blocked ? "Conta bloqueada e sessões encerradas." : "Conta desbloqueada." };
}

export async function adminRevokeSessionsAction(id: string): Promise<AdminActionResult> {
  const t = await loadTargetUser(id);
  if (!t.ok) return t.result;
  await revokeUserSessions(t.user._id);
  return { ok: true, message: "Sessões encerradas. A pessoa precisa entrar de novo." };
}

export async function adminSendPasswordResetAction(id: string): Promise<AdminActionResult> {
  const t = await loadTargetUser(id);
  if (!t.ok) return t.result;
  if (t.user.blockedAt) return { ok: false, error: "Desbloqueie a conta antes de enviar o link." };
  const { id: resetId, token } = await createPasswordResetToken(t.user._id);
  const sent = await sendPasswordResetEmail({
    to: t.user.email,
    name: t.user.name,
    link: `${await getAppUrl()}/redefinir-senha?token=${encodeURIComponent(token)}`,
    expiresInMinutes: RESET_TOKEN_TTL_MINUTES,
    resetId: resetId.toHexString(),
  });
  return sent ? { ok: true, message: `Link de nova senha enviado para ${t.user.email}.` } : { ok: false, error: "Não foi possível enviar o e-mail." };
}

/** Envia o e-mail de boas-vindas para quem ainda não recebeu (ex.: contas criadas antes dele existir). */
export async function adminSendWelcomeEmailAction(id: string): Promise<AdminActionResult> {
  if (!(await getAdminSession())) return NOT_ADMIN;
  if (!objectIdSchema.safeParse(id).success) return { ok: false, error: "ID inválido." };
  const user = await getUserById(new ObjectId(id));
  if (!user) return { ok: false, error: "Usuário não encontrado." };
  if (user.blockedAt) return { ok: false, error: "Conta bloqueada: desbloqueie antes de enviar." };
  if (user.welcomeEmailSentAt) return { ok: false, error: "Essa pessoa já recebeu o e-mail de boas-vindas." };

  const sent = await deliverWelcomeEmail(user, await getAppUrl());
  if (!sent) return { ok: false, error: "Não foi possível enviar o e-mail." };
  revalidatePath("/admin/usuarios");
  return { ok: true, message: `Boas-vindas enviado para ${user.email}.` };
}

// ---------- Aviso de atualização dos termos ----------

const TERMS_BATCH = 25;
/** O Resend aceita poucas requisições por segundo; espaça os envios do lote. */
const TERMS_SEND_GAP_MS = 600;

export type TermsBatchResult =
  | { ok: true; sent: number; failedIds: string[]; remaining: number }
  | { ok: false; error: string };

/**
 * Envia o aviso da versão vigente para o próximo lote de contas com aceite desatualizado que ainda
 * não foram avisadas. O painel chama de novo enquanto `remaining` > 0 (e mostra o progresso).
 * Quem falhar fica sem a marca e volta a ser tentado num próximo clique.
 */
export async function adminSendTermsUpdateBatchAction(skipIds: string[] = []): Promise<TermsBatchResult> {
  if (!(await getAdminSession())) return { ok: false, error: "Acesso restrito a administradores." };
  const skip = new Set(skipIds.filter((id) => objectIdSchema.safeParse(id).success).slice(0, 1000));
  const candidates = (await listUsersPendingTermsNotice(TERMS_BATCH + skip.size)).filter(
    (u) => !skip.has(u._id.toHexString()),
  );
  const batch = candidates.slice(0, TERMS_BATCH);
  const appUrl = await getAppUrl();

  let sent = 0;
  const failedIds: string[] = [];
  for (const [i, user] of batch.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, TERMS_SEND_GAP_MS));
    if (await deliverTermsUpdateEmail(user, appUrl)) sent++;
    else failedIds.push(user._id.toHexString());
  }
  revalidatePath("/admin/usuarios");
  const { pending } = await getTermsStatus();
  // As que falharam continuam pendentes, mas o painel as pula nesta rodada.
  return { ok: true, sent, failedIds, remaining: Math.max(0, pending - skip.size - failedIds.length) };
}

/** Aviso individual (botão na linha do usuário). */
export async function adminSendTermsUpdateAction(id: string): Promise<AdminActionResult> {
  if (!(await getAdminSession())) return NOT_ADMIN;
  if (!objectIdSchema.safeParse(id).success) return { ok: false, error: "ID inválido." };
  const user = await getUserById(new ObjectId(id));
  if (!user) return { ok: false, error: "Usuário não encontrado." };
  if (user.blockedAt) return { ok: false, error: "Conta bloqueada: desbloqueie antes de enviar." };
  if (user.termsVersion === TERMS_VERSION) return { ok: false, error: "Essa pessoa já aceitou a versão vigente." };
  if (!(await deliverTermsUpdateEmail(user, await getAppUrl()))) return { ok: false, error: "Não foi possível enviar o e-mail." };
  revalidatePath("/admin/usuarios");
  return { ok: true, message: `Aviso dos novos termos enviado para ${user.email}.` };
}

export async function adminDeleteUserAction(id: string): Promise<AdminActionResult> {
  const t = await loadTargetUser(id);
  if (!t.ok) return t.result;
  await deleteUserCascade(t.user._id);
  revalidateAll();
  return { ok: true, message: "Conta e time excluídos." };
}

// ---------- Dados abertos (Câmara/Senado) ----------

const CHAMBER_NAME = { camara: "Câmara", senado: "Senado" } as const;

/** Baixa de novo as listas da Câmara e do Senado (salvas no MongoDB) e atualiza o catálogo com elas. */
export async function adminRefreshParliamentAction(): Promise<AdminActionResult> {
  if (!(await getAdminSession())) return NOT_ADMIN;

  const refresh = await refreshParliament();
  const failed = (["camara", "senado"] as const).filter((c) => !refresh[c].ok);
  if (failed.length === 2) {
    return { ok: false, error: "Câmara e Senado não responderam agora. Nada foi alterado; tente de novo em alguns minutos." };
  }

  const report = await syncPoliticiansWithParliament(await allParliamentarians());
  revalidateAll();

  const lists = (["camara", "senado"] as const)
    .map((c) => {
      const r = refresh[c];
      return r.ok ? `${CHAMBER_NAME[c]}: ${r.count}` : `${CHAMBER_NAME[c]}: falhou (usando a última lista salva)`;
    })
    .join(" · ");
  const parts = [
    `${report.updated} atualizada(s)`,
    `${report.linked} ligada(s) pelo nome`,
    `${report.leftOffice} fora de exercício`,
  ];
  return { ok: true, message: `Listas baixadas — ${lists}. Catálogo: ${parts.join(", ")} (de ${report.checked} conferidas).` };
}
