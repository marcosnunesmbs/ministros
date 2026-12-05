import "server-only";
import { ObjectId } from "mongodb";
import { getSession } from "./auth";
import { getUserById } from "@/repositories/users";
import { hasAcceptedCurrentTerms } from "./legal";

export interface CurrentUser {
  id: ObjectId;
  email: string;
  name?: string;
  /** Ainda não aceitou a versão vigente dos Termos/Política (mostra alerta em "Minha conta"). */
  termsPending: boolean;
}

/**
 * Usuário logado, conferido no banco:
 * - um JWT válido de uma conta excluída não dá acesso;
 * - sessões emitidas antes da última troca de senha (ou de "encerrar sessões") deixam de valer;
 * - conta bloqueada pelo admin perde o acesso na hora.
 * `stale: true` indica cookie que deve ser limpo via /sair.
 */
export async function getCurrentUser(): Promise<{ user: CurrentUser | null; stale: boolean }> {
  const session = await getSession();
  if (!session) return { user: null, stale: false };
  if (!ObjectId.isValid(session.userId)) return { user: null, stale: true };
  const doc = await getUserById(new ObjectId(session.userId));
  if (!doc) return { user: null, stale: true };
  if (doc.blockedAt) return { user: null, stale: true };
  const cutoff = Math.max(doc.passwordChangedAt?.getTime() ?? 0, doc.sessionsRevokedAt?.getTime() ?? 0);
  if (cutoff && (session.issuedAt ?? 0) < Math.floor(cutoff / 1000)) return { user: null, stale: true };
  return {
    user: { id: doc._id, email: doc.email, name: doc.name, termsPending: !hasAcceptedCurrentTerms(doc) },
    stale: false,
  };
}
