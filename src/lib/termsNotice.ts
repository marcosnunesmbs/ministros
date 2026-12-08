import "server-only";
import type { UserDoc } from "@/lib/types";
import { sendTermsUpdateEmail } from "@/lib/email";
import { CURRENT_TERMS, termsChangesSince } from "@/lib/legal";
import { signTermsToken } from "@/lib/termsToken";
import { markTermsNoticeSent } from "@/repositories/users";

/** Link assinado da página de revisão/aceite da versão vigente. */
export async function termsUpdateLink(userId: string, appUrl: string): Promise<string> {
  const token = await signTermsToken(userId, CURRENT_TERMS.version);
  return `${appUrl}/termos/atualizacao?t=${encodeURIComponent(token)}`;
}

/**
 * Envia o aviso de atualização dos termos (com o resumo do que mudou desde a versão que a pessoa
 * aceitou) e, se deu certo, grava no usuário para qual versão ele foi avisado.
 */
export async function deliverTermsUpdateEmail(
  user: Pick<UserDoc, "_id" | "email" | "name" | "termsVersion">,
  appUrl: string,
): Promise<boolean> {
  const id = user._id.toHexString();
  const sent = await sendTermsUpdateEmail({
    to: user.email,
    name: user.name,
    userId: id,
    version: CURRENT_TERMS.version,
    versionLabel: CURRENT_TERMS.label,
    changes: termsChangesSince(user.termsVersion).flatMap((v) => v.changes),
    link: await termsUpdateLink(id, appUrl),
    appUrl,
  });
  if (sent) await markTermsNoticeSent(user._id, CURRENT_TERMS.version);
  return sent;
}
