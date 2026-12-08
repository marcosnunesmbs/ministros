"use server";

import { after } from "next/server";
import { track } from "@/lib/metrics";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { ObjectId } from "mongodb";
import { TERMS_VERSION } from "@/lib/legal";
import { verifyTermsToken } from "@/lib/termsToken";
import { getCurrentUser } from "@/lib/currentUser";
import { sendPasswordResetEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rateLimit";
import { TURNSTILE_FIELD, verifyTurnstile } from "@/lib/turnstile";
import { getAppUrl } from "@/lib/url";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  profileSchema,
  resetPasswordSchema,
} from "@/lib/validation";
import {
  RESET_TOKEN_TTL_MINUTES,
  consumePasswordResetToken,
  createPasswordResetToken,
} from "@/repositories/passwordResets";
import {
  acceptTerms,
  deleteUserCascade,
  findUserByEmail,
  getUserById,
  touchLastLogin,
  updateUserName,
  updateUserPassword,
} from "@/repositories/users";

export interface FormState {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
}

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

function flattenErrors(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0] ?? "form")] ??= i.message;
  return out;
}

const FORGOT_MESSAGE =
  "Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira também a caixa de spam.";

/** "Esqueci minha senha": sempre responde igual, exista ou não a conta (não revela e-mails cadastrados). */
export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = { email: String(formData.get("email") ?? "") };
  const parsed = forgotPasswordSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: flattenErrors(parsed.error.issues), values: raw };

  const ip = await clientIp();
  if (!rateLimit(`forgot:ip:${ip}`, 10, 60 * 60 * 1000)) {
    return { error: "Muitas tentativas. Tente novamente mais tarde.", values: raw };
  }

  const captcha = await verifyTurnstile(formData.get(TURNSTILE_FIELD), ip);
  if (!captcha.ok) return { error: captcha.error, values: raw };

  const email = parsed.data.email;
  // Limite por e-mail é silencioso: evita usar o formulário para lotar a caixa de alguém.
  if (rateLimit(`forgot:email:${email}`, 3, 60 * 60 * 1000)) {
    let appUrl: string;
    try {
      appUrl = await getAppUrl();
    } catch (err) {
      console.error("[forgot-password]", err);
      return { ok: true, message: FORGOT_MESSAGE };
    }
    // Envia depois da resposta: o tempo de resposta não denuncia se a conta existe.
    after(async () => {
      try {
        const user = await findUserByEmail(email);
        if (!user || user.blockedAt) return;
        track.passwordReset();
        const { id, token } = await createPasswordResetToken(user._id);
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          link: `${appUrl}/redefinir-senha?token=${encodeURIComponent(token)}`,
          expiresInMinutes: RESET_TOKEN_TTL_MINUTES,
          resetId: id.toHexString(),
        });
      } catch (err) {
        console.error("[forgot-password] falha ao gerar/enviar o link:", err);
      }
    });
  }

  return { ok: true, message: FORGOT_MESSAGE };
}

/** Redefine a senha a partir do link do e-mail e já entra na conta. */
export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({
    token: String(formData.get("token") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) {
    const fieldErrors = flattenErrors(parsed.error.issues);
    if (fieldErrors.token) return { error: "Link inválido ou expirado. Peça um novo." };
    return { fieldErrors };
  }

  const ip = await clientIp();
  if (!rateLimit(`reset:ip:${ip}`, 20, 15 * 60 * 1000)) {
    return { error: "Muitas tentativas. Aguarde alguns minutos." };
  }

  const userId = await consumePasswordResetToken(parsed.data.token);
  const user = userId ? await getUserById(userId) : null;
  if (!user) return { error: "Link inválido ou expirado. Peça um novo." };
  if (user.blockedAt) return { error: "Esta conta está bloqueada. Fale com a administração do site." };

  await updateUserPassword(user._id, await hashPassword(parsed.data.password));
  await touchLastLogin(user._id);
  await createSession({ userId: user._id.toHexString(), email: user.email });
  redirect("/conta?senha=redefinida");
}

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await getCurrentUser();
  if (!user) return { error: "Sessão expirada. Faça login novamente." };

  const raw = { name: String(formData.get("name") ?? "") };
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: flattenErrors(parsed.error.issues), values: raw };

  await updateUserName(user.id, parsed.data.name);
  revalidatePath("/", "layout");
  return { ok: true, message: parsed.data.name ? "Nome salvo." : "Nome removido.", values: { name: parsed.data.name ?? "" } };
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await getCurrentUser();
  if (!user) return { error: "Sessão expirada. Faça login novamente." };

  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) return { fieldErrors: flattenErrors(parsed.error.issues) };

  if (!rateLimit(`change-password:${user.id.toHexString()}`, 10, 15 * 60 * 1000)) {
    return { error: "Muitas tentativas. Aguarde alguns minutos." };
  }

  const doc = await getUserById(user.id);
  if (!doc || !(await verifyPassword(parsed.data.currentPassword, doc.passwordHash))) {
    return { fieldErrors: { currentPassword: "Senha atual incorreta." } };
  }

  await updateUserPassword(doc._id, await hashPassword(parsed.data.password));
  // Sessões antigas (outros aparelhos) caem; esta recebe um token novo.
  await createSession({ userId: doc._id.toHexString(), email: doc.email });
  return { ok: true, message: "Senha alterada. Você saiu automaticamente dos outros aparelhos." };
}

// ---------- LGPD: aceite dos termos e exclusão da conta ----------

export async function acceptTermsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await getCurrentUser();
  if (!user) return { error: "Sessão expirada. Faça login novamente." };
  if (formData.get("acceptTerms") !== "on") {
    return { fieldErrors: { acceptTerms: "Marque a caixa para aceitar os Termos de uso e a Política de privacidade." } };
  }
  await acceptTerms(user.id, TERMS_VERSION, "conta");
  revalidatePath("/", "layout");
  return { ok: true, message: "Pronto! Aceite registrado." };
}

/**
 * Aceite pelo link do e-mail de atualização (sem login): o token assinado identifica a conta e a
 * versão. Só vale para a versão vigente; se os termos mudaram de novo, a pessoa vê a versão nova.
 */
export async function acceptTermsByLinkAction(token: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const claim = await verifyTermsToken(token);
  if (!claim || !ObjectId.isValid(claim.userId)) return { error: "Link inválido ou expirado. Entre na sua conta para aceitar." };
  if (claim.version !== TERMS_VERSION) return { error: "Os termos mudaram desde este e-mail. Entre na sua conta para ver a versão atual." };
  if (formData.get("acceptTerms") !== "on") {
    return { fieldErrors: { acceptTerms: "Marque a caixa para aceitar os Termos de uso e a Política de privacidade." } };
  }
  const user = await getUserById(new ObjectId(claim.userId));
  if (!user || user.blockedAt) return { error: "Conta não encontrada." };
  if (user.termsVersion !== TERMS_VERSION) await acceptTerms(user._id, TERMS_VERSION, "email");
  revalidatePath("/", "layout");
  return { ok: true, message: "Pronto! Aceite da nova versão registrado. Obrigado." };
}

const DELETE_CONFIRMATION = "EXCLUIR";

/** Exclui a própria conta (time, links de senha e autoria das sugestões) depois de conferir a senha. */
export async function deleteAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await getCurrentUser();
  if (!user) return { error: "Sessão expirada. Faça login novamente." };

  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "").trim().toUpperCase();
  const fieldErrors: Record<string, string> = {};
  if (!password) fieldErrors.password = "Digite sua senha.";
  if (confirmation !== DELETE_CONFIRMATION) fieldErrors.confirmation = `Digite ${DELETE_CONFIRMATION} para confirmar.`;
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  if (!rateLimit(`delete-account:${user.id.toHexString()}`, 5, 15 * 60 * 1000)) {
    return { error: "Muitas tentativas. Aguarde alguns minutos." };
  }

  const doc = await getUserById(user.id);
  if (!doc || !(await verifyPassword(password, doc.passwordHash))) {
    return { fieldErrors: { password: "Senha incorreta." } };
  }

  await deleteUserCascade(doc._id);
  await destroySession();
  revalidatePath("/ranking");
  redirect("/?conta=excluida");
}
