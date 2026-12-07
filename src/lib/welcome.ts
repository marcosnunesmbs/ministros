import "server-only";
import type { UserDoc } from "@/lib/types";
import { sendWelcomeEmail } from "@/lib/email";
import { markWelcomeEmailSent } from "@/repositories/users";

/** Envia o e-mail de boas-vindas e, se deu certo, registra no usuário (o admin vê quem ainda não recebeu). */
export async function deliverWelcomeEmail(user: Pick<UserDoc, "_id" | "email" | "name">, appUrl: string): Promise<boolean> {
  const sent = await sendWelcomeEmail({
    to: user.email,
    name: user.name,
    appUrl,
    userId: user._id.toHexString(),
  });
  if (sent) await markWelcomeEmailSent(user._id);
  return sent;
}
