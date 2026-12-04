import "server-only";
import { ObjectId } from "mongodb";
import { getSession } from "./auth";
import { getUserById } from "@/repositories/users";

export interface CurrentUser {
  id: ObjectId;
  email: string;
  name?: string;
}

/**
 * Usuário logado, conferido no banco:
 * - um JWT válido de uma conta excluída não dá acesso;
 * - sessões emitidas antes da última troca de senha deixam de valer.
 * `stale: true` indica cookie que deve ser limpo via /sair.
 */
export async function getCurrentUser(): Promise<{ user: CurrentUser | null; stale: boolean }> {
  const session = await getSession();
  if (!session) return { user: null, stale: false };
  if (!ObjectId.isValid(session.userId)) return { user: null, stale: true };
  const doc = await getUserById(new ObjectId(session.userId));
  if (!doc) return { user: null, stale: true };
  if (doc.passwordChangedAt && (session.issuedAt ?? 0) < Math.floor(doc.passwordChangedAt.getTime() / 1000)) {
    return { user: null, stale: true };
  }
  return { user: { id: doc._id, email: doc.email, name: doc.name }, stale: false };
}
