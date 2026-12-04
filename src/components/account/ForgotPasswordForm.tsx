"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { forgotPasswordAction, type FormState } from "@/app/actions/account";
import { Turnstile } from "../Turnstile";
import { FieldError, FormMessage, buttonClass, inputClass } from "./ui";

export function ForgotPasswordForm({ turnstileSiteKey }: { turnstileSiteKey?: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(forgotPasswordAction, {});
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const waitingCaptcha = !!turnstileSiteKey && !captchaToken;

  if (state.ok) {
    return (
      <div className="mt-8 space-y-6">
        <FormMessage message={state.message} />
        <Link href="/login" className="block text-center text-sm font-medium text-emerald-700 hover:underline">
          Voltar para o login
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-8 space-y-4" noValidate>
      <label className="block text-sm font-medium">
        E-mail da conta
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email}
          className={inputClass}
        />
        <FieldError message={state.fieldErrors?.email} />
      </label>

      <FormMessage error={state.error} />

      {turnstileSiteKey && (
        <Turnstile siteKey={turnstileSiteKey} action="forgot" resetSignal={state} onTokenChange={setCaptchaToken} />
      )}

      <button disabled={pending || waitingCaptcha} className={`w-full ${buttonClass}`}>
        {pending ? "Enviando…" : waitingCaptcha ? "Verificando que você não é um robô…" : "Enviar link"}
      </button>

      <p className="text-center text-sm text-stone-600">
        Lembrou?{" "}
        <Link href="/login" className="font-medium text-emerald-700 hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
