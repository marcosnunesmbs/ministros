import "server-only";
import { getCurrentUser } from "./currentUser";
import type { SessionPayload } from "./session";

/** E-mails com acesso ao painel admin, definidos em ADMIN_EMAILS (separados por vírgula). */
function adminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAdminEmail(email: string | undefined | null): boolean {
  return !!email && adminEmails().has(email.toLowerCase());
}

/** Retorna a sessão se o usuário logado for admin; caso contrário, null. */
export async function getAdminSession(): Promise<SessionPayload | null> {
  const { user } = await getCurrentUser();
  return user && isAdminEmail(user.email) ? { userId: user.id.toHexString(), email: user.email } : null;
}
