"use server";

import { TERMS_VERSION } from "@/lib/legal";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getAppUrl } from "@/lib/url";
import { deliverWelcomeEmail } from "@/lib/welcome";
import { track } from "@/lib/metrics";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { TURNSTILE_FIELD, verifyTurnstile } from "@/lib/turnstile";
import { loginSchema, signupSchema } from "@/lib/validation";
import { createUser, findUserByEmail, touchLastLogin } from "@/repositories/users";

export interface AuthFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  email?: string;
}

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

function safeNext(next: FormDataEntryValue | null): string {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/montar";
}

function flattenErrors(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? "form");
    out[key] ??= i.message;
  }
  return out;
}

export async function signupAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
    acceptTerms: formData.get("acceptTerms") === "on" ? "on" : undefined,
  };
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: flattenErrors(parsed.error.issues), email: raw.email };
  }

  const ip = await clientIp();
  if (!rateLimit(`signup:${ip}`, 10, 60 * 60 * 1000)) {
    return { error: "Muitas tentativas. Tente novamente mais tarde.", email: raw.email };
  }

  const captcha = await verifyTurnstile(formData.get(TURNSTILE_FIELD), ip);
  if (!captcha.ok) return { error: captcha.error, email: raw.email };

  const user = await createUser(parsed.data.email, await hashPassword(parsed.data.password), {
    termsVersion: TERMS_VERSION,
  });
  if (!user) {
    return { fieldErrors: { email: "Este e-mail já está cadastrado." }, email: raw.email };
  }

  track.signup();
  await touchLastLogin(user._id);
  await createSession({ userId: user._id.toHexString(), email: user.email });

  // Boas-vindas depois da resposta, para não atrasar o cadastro. Se falhar, o admin vê e reenvia.
  const appUrl = await getAppUrl().catch((err) => {
    console.error("[email] boas-vindas não enviado:", err);
    return null;
  });
  if (appUrl) {
    after(async () => {
      try {
        await deliverWelcomeEmail(user, appUrl);
      } catch (err) {
        console.error("[email] falha no e-mail de boas-vindas:", err);
      }
    });
  }

  redirect("/montar");
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: flattenErrors(parsed.error.issues), email: raw.email };
  }

  const ip = await clientIp();
  const okIp = rateLimit(`login:ip:${ip}`, 30, 15 * 60 * 1000);
  const okEmail = rateLimit(`login:email:${parsed.data.email}`, 10, 15 * 60 * 1000);
  if (!okIp || !okEmail) {
    track.login("rate_limited");
    return { error: "Muitas tentativas. Aguarde alguns minutos.", email: raw.email };
  }

  const captcha = await verifyTurnstile(formData.get(TURNSTILE_FIELD), ip);
  if (!captcha.ok) {
    track.login("captcha");
    return { error: captcha.error, email: raw.email };
  }

  const user = await findUserByEmail(parsed.data.email);
  const valid = user ? await verifyPassword(parsed.data.password, user.passwordHash) : false;
  if (!user || !valid) {
    track.login("invalid");
    return { error: "E-mail ou senha inválidos.", email: raw.email };
  }
  // Só revela o bloqueio para quem acertou a senha.
  if (user.blockedAt) {
    track.login("blocked");
    return { error: "Esta conta está bloqueada. Fale com a administração do site.", email: raw.email };
  }

  track.login("ok");
  await touchLastLogin(user._id);
  await createSession({ userId: user._id.toHexString(), email: user.email });
  redirect(safeNext(formData.get("next")));
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}
