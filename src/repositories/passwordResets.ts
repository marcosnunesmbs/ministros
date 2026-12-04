import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db";
import type { PasswordResetDoc } from "@/lib/types";

export const RESET_TOKEN_TTL_MINUTES = 60;

async function resets() {
  return (await getDb()).collection<PasswordResetDoc>("password_resets");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Gera um token novo (e descarta os anteriores do usuário). Retorna o token puro, para o link. */
export async function createPasswordResetToken(userId: ObjectId): Promise<{ id: ObjectId; token: string }> {
  const col = await resets();
  await col.deleteMany({ userId });
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const doc: PasswordResetDoc = {
    _id: new ObjectId(),
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MINUTES * 60 * 1000),
    createdAt: now,
  };
  await col.insertOne(doc);
  return { id: doc._id, token };
}

const validFilter = (token: string) => ({
  tokenHash: hashToken(token),
  usedAt: { $exists: false },
  expiresAt: { $gt: new Date() },
});

/** Só confere se o token ainda vale (para exibir a página). */
export async function isPasswordResetTokenValid(token: string): Promise<boolean> {
  return (await (await resets()).countDocuments(validFilter(token), { limit: 1 })) > 0;
}

/** Marca o token como usado de forma atômica e devolve o usuário dono dele (uso único). */
export async function consumePasswordResetToken(token: string): Promise<ObjectId | null> {
  const col = await resets();
  const doc = await col.findOneAndUpdate(validFilter(token), { $set: { usedAt: new Date() } });
  if (!doc) return null;
  await col.deleteMany({ userId: doc.userId, _id: { $ne: doc._id } });
  return doc.userId;
}
