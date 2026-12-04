import "server-only";
import { ObjectId } from "mongodb";
import { getDb, isDuplicateKeyError } from "@/lib/db";
import type { UserDoc } from "@/lib/types";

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
export async function createUser(email: string, passwordHash: string): Promise<UserDoc | null> {
  const doc: UserDoc = {
    _id: new ObjectId(),
    email: email.toLowerCase(),
    passwordHash,
    createdAt: new Date(),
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
