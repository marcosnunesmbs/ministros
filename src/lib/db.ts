import { MongoClient, type Db } from "mongodb";

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  var _mongoIndexesPromise: Promise<void> | undefined;
}

export function getClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI não está definida. Configure-a no .env ou nas variáveis de ambiente.");
  }
  if (!globalThis._mongoClientPromise) {
    globalThis._mongoClientPromise = new MongoClient(uri).connect().catch((err) => {
      globalThis._mongoClientPromise = undefined;
      throw err;
    });
  }
  return globalThis._mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getClient();
  const db = client.db(process.env.MONGODB_DB || "timeministros");
  if (!globalThis._mongoIndexesPromise) {
    globalThis._mongoIndexesPromise = ensureIndexes(db).catch((err) => {
      globalThis._mongoIndexesPromise = undefined;
      throw err;
    });
  }
  await globalThis._mongoIndexesPromise;
  return db;
}

export async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("politicians").createIndex({ normalizedName: 1 }, { unique: true }),
    db.collection("politicians").createIndex({ externalRef: 1 }, { sparse: true }),
    db.collection("politicians").createIndex({ aliases: 1 }, { sparse: true }),
    db.collection("teams").createIndex({ userId: 1 }, { unique: true }),
    db.collection("teams").createIndex({ shareId: 1 }, { unique: true }),
    db.collection("users").createIndex({ createdAt: -1 }),
    db.collection("password_resets").createIndex({ tokenHash: 1 }, { unique: true }),
    // TTL: o Mongo apaga tokens expirados sozinho.
    db.collection("password_resets").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
}

export function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}
