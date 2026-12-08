import "server-only";
import { ObjectId } from "mongodb";
import { getDb, isDuplicateKeyError } from "@/lib/db";
import { escapeRegex } from "@/lib/normalize";
import type { UserDoc } from "@/lib/types";
import { TERMS_VERSION, type TermsAcceptanceVia } from "@/lib/legal";

async function users() {
  return (await getDb()).collection<UserDoc>("users");
}

export async function findUserByEmail(email: string): Promise<UserDoc | null> {
  return (await users()).findOne({ email: email.toLowerCase() });
}

export async function getUserById(id: ObjectId): Promise<UserDoc | null> {
  return (await users()).findOne({ _id: id });
}

/** Cria o usuário. Retorna null se o e-mail já estiver cadastrado. */
export async function createUser(
  email: string,
  passwordHash: string,
  opts: { termsVersion?: string } = {},
): Promise<UserDoc | null> {
  const now = new Date();
  const doc: UserDoc = {
    _id: new ObjectId(),
    email: email.toLowerCase(),
    passwordHash,
    createdAt: now,
    ...(opts.termsVersion
      ? {
          termsAcceptedAt: now,
          termsVersion: opts.termsVersion,
          termsAcceptances: [{ version: opts.termsVersion, acceptedAt: now, via: "cadastro" as const }],
        }
      : {}),
  };
  try {
    await (await users()).insertOne(doc);
    return doc;
  } catch (err) {
    if (isDuplicateKeyError(err)) return null;
    throw err;
  }
}

export async function updateUserName(id: ObjectId, name: string | undefined): Promise<void> {
  const now = new Date();
  await (await users()).updateOne(
    { _id: id },
    name ? { $set: { name, updatedAt: now } } : { $unset: { name: "" }, $set: { updatedAt: now } },
  );
}

/** Troca a senha e invalida as sessões emitidas antes deste momento. */
export async function updateUserPassword(id: ObjectId, passwordHash: string): Promise<Date> {
  const now = new Date();
  await (await users()).updateOne({ _id: id }, { $set: { passwordHash, passwordChangedAt: now, updatedAt: now } });
  return now;
}

export async function markWelcomeEmailSent(id: ObjectId): Promise<void> {
  await (await users()).updateOne({ _id: id }, { $set: { welcomeEmailSentAt: new Date() } });
}

export async function touchLastLogin(id: ObjectId): Promise<void> {
  await (await users()).updateOne({ _id: id }, { $set: { lastLoginAt: new Date() } });
}

// ---------- Admin ----------

export type UserFilter = "todos" | "ativos" | "bloqueados" | "sem-time" | "sem-boas-vindas" | "termos-desatualizados";

/** Aceite ausente ou de uma versão anterior à vigente. */
const TERMS_OUTDATED = { termsVersion: { $ne: TERMS_VERSION } };
/** Ainda não recebeu o aviso por e-mail da versão vigente (contas bloqueadas ficam de fora). */
const TERMS_NOTICE_PENDING = { ...TERMS_OUTDATED, "termsNotice.version": { $ne: TERMS_VERSION }, blockedAt: { $exists: false } };

export interface AdminUserRow {
  _id: ObjectId;
  email: string;
  name?: string;
  createdAt: Date;
  lastLoginAt?: Date;
  blockedAt?: Date;
  welcomeEmailSentAt?: Date;
  termsVersion?: string;
  termsNotice?: UserDoc["termsNotice"];
  picks: number;
  shareId?: string;
}

/** Lista paginada com o tamanho do time de cada usuário. */
export async function listUsersForAdmin({
  query = "",
  filter = "todos",
  page = 1,
  pageSize = 50,
}: {
  query?: string;
  filter?: UserFilter;
  page?: number;
  pageSize?: number;
}): Promise<{ items: AdminUserRow[]; total: number }> {
  const q = query.trim();
  const escaped = escapeRegex(q);
  const match: Record<string, unknown> = q
    ? { $or: [{ email: { $regex: escaped, $options: "i" } }, { name: { $regex: escaped, $options: "i" } }] }
    : {};
  if (filter === "bloqueados") match.blockedAt = { $exists: true };
  if (filter === "sem-boas-vindas") match.welcomeEmailSentAt = { $exists: false };
  if (filter === "termos-desatualizados") Object.assign(match, TERMS_OUTDATED);
  if (filter === "ativos") match.lastLoginAt = { $gte: new Date(Date.now() - 7 * 24 * 3600 * 1000) };

  const pipeline: object[] = [
    { $match: match },
    { $lookup: { from: "teams", localField: "_id", foreignField: "userId", as: "team" } },
    {
      $addFields: {
        picks: { $size: { $objectToArray: { $ifNull: [{ $first: "$team.picks" }, {}] } } },
        shareId: { $first: "$team.shareId" },
      },
    },
  ];
  if (filter === "sem-time") pipeline.push({ $match: { picks: 0 } });

  const [result] = await (await users())
    .aggregate<{ items: AdminUserRow[]; total: { n: number }[] }>([
      ...pipeline,
      {
        $facet: {
          items: [
            { $sort: { createdAt: -1 } },
            { $skip: (Math.max(page, 1) - 1) * pageSize },
            { $limit: pageSize },
            { $project: { email: 1, name: 1, createdAt: 1, lastLoginAt: 1, blockedAt: 1, welcomeEmailSentAt: 1, termsVersion: 1, termsNotice: 1, picks: 1, shareId: 1 } },
          ],
          total: [{ $count: "n" }],
        },
      },
    ])
    .toArray();
  return { items: result?.items ?? [], total: result?.total[0]?.n ?? 0 };
}

export async function setUserBlocked(id: ObjectId, blocked: boolean): Promise<boolean> {
  const res = await (await users()).updateOne(
    { _id: id },
    blocked ? { $set: { blockedAt: new Date() } } : { $unset: { blockedAt: "" } },
  );
  return res.matchedCount > 0;
}

/** Derruba todas as sessões abertas do usuário (ele precisa entrar de novo). */
export async function revokeUserSessions(id: ObjectId): Promise<boolean> {
  const res = await (await users()).updateOne({ _id: id }, { $set: { sessionsRevokedAt: new Date() } });
  return res.matchedCount > 0;
}

/** Registra o aceite dos Termos/Política na versão informada (vale como o último aceite e entra no histórico). */
export async function acceptTerms(id: ObjectId, version: string, via: TermsAcceptanceVia): Promise<void> {
  const now = new Date();
  await (await users()).updateOne(
    { _id: id },
    {
      $set: { termsAcceptedAt: now, termsVersion: version, updatedAt: now },
      $push: { termsAcceptances: { version, acceptedAt: now, via } },
    },
  );
}

// ---------- Aviso de atualização dos termos ----------

export interface TermsStatus {
  /** Contas com aceite ausente ou de versão anterior. */
  outdated: number;
  /** Dessas, quantas já receberam o aviso da versão vigente. */
  notified: number;
  /** Quantas ainda podem receber o aviso (não avisadas e não bloqueadas). */
  pending: number;
}

export async function getTermsStatus(): Promise<TermsStatus> {
  const col = await users();
  const [outdated, notified, pending] = await Promise.all([
    col.countDocuments(TERMS_OUTDATED),
    col.countDocuments({ ...TERMS_OUTDATED, "termsNotice.version": TERMS_VERSION }),
    col.countDocuments(TERMS_NOTICE_PENDING),
  ]);
  return { outdated, notified, pending };
}

/** Próximas contas a avisar (as mais antigas primeiro). */
export async function listUsersPendingTermsNotice(limit: number): Promise<UserDoc[]> {
  return (await users()).find(TERMS_NOTICE_PENDING).sort({ createdAt: 1 }).limit(limit).toArray();
}

export async function markTermsNoticeSent(id: ObjectId, version: string): Promise<void> {
  await (await users()).updateOne({ _id: id }, { $set: { termsNotice: { version, sentAt: new Date() } } });
}

/** Marca que o link do aviso foi aberto (só a primeira vez, e só se o aviso for da mesma versão). */
export async function markTermsNoticeOpened(id: ObjectId, version: string): Promise<void> {
  await (await users()).updateOne(
    { _id: id, "termsNotice.version": version, "termsNotice.openedAt": { $exists: false } },
    { $set: { "termsNotice.openedAt": new Date() } },
  );
}

/**
 * Apaga a conta e tudo que é dela: time, pedidos de redefinição de senha e o vínculo com
 * as figuras que sugeriu (as figuras continuam no catálogo, sem autoria, porque podem estar
 * em times de outras pessoas).
 */
export async function deleteUserCascade(id: ObjectId): Promise<boolean> {
  const db = await getDb();
  await db.collection("teams").deleteMany({ userId: id });
  await db.collection("password_resets").deleteMany({ userId: id });
  await db.collection("politicians").updateMany({ createdBy: id }, { $unset: { createdBy: "" } });
  const res = await db.collection("users").deleteOne({ _id: id });
  return res.deletedCount > 0;
}
