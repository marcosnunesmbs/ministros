"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { AuthFormState } from "@/app/actions/auth";
import { Turnstile } from "./Turnstile";
import { TermsCheckbox } from "./account/TermsCheckbox";

interface Props {
  mode: "login" | "signup";
  action: (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  next?: string;
  /** Site key do Cloudflare Turnstile; sem ela o captcha não é exibido (só em desenvolvimento). */
  turnstileSiteKey?: string;
}

const inputClass =
  "mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";

export function AuthForm({ mode, action, next, turnstileSiteKey }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const waitingCaptcha = !!turnstileSiteKey && !captchaToken;
  const isSignup = mode === "signup";

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-bold tracking-tight">{isSignup ? "Criar conta" : "Entrar"}</h1>
      <p className="mt-1 text-sm text-stone-600">
        {isSignup ? "Crie sua conta para montar seu time." : "Bem-vindo de volta."}
      </p>

      <form action={formAction} className="mt-8 space-y-4" noValidate>
        {next && <input type="hidden" name="next" value={next} />}

        <label className="block text-sm font-medium">
          E-mail
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={state.email}
            className={inputClass}
          />
          {state.fieldErrors?.email && <span className="mt-1 block text-xs text-red-600">{state.fieldErrors.email}</span>}
        </label>

        <label className="block text-sm font-medium">
          Senha
          <input
            name="password"
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            required
            minLength={isSignup ? 8 : undefined}
            className={inputClass}
          />
          {state.fieldErrors?.password && (
            <span className="mt-1 block text-xs text-red-600">{state.fieldErrors.password}</span>
          )}
        </label>

        {!isSignup && (
          <p className="-mt-2 text-right text-sm">
            <Link href="/esqueci-senha" className="text-emerald-700 hover:underline">
              Esqueci minha senha
            </Link>
          </p>
        )}

        {isSignup && (
          <label className="block text-sm font-medium">
            Confirmar senha
            <input name="confirmPassword" type="password" autoComplete="new-password" required className={inputClass} />
            {state.fieldErrors?.confirmPassword && (
              <span className="mt-1 block text-xs text-red-600">{state.fieldErrors.confirmPassword}</span>
            )}
          </label>
        )}

        {isSignup && <TermsCheckbox error={state.fieldErrors?.acceptTerms} />}

        {state.error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}

        {turnstileSiteKey && (
          <Turnstile
            siteKey={turnstileSiteKey}
            action={mode}
            resetSignal={state}
            onTokenChange={setCaptchaToken}
          />
        )}

        <button
          disabled={pending || waitingCaptcha}
          className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {pending ? "Aguarde…" : waitingCaptcha ? "Verificando que você não é um robô…" : isSignup ? "Criar conta" : "Entrar"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-stone-600">
        {isSignup ? (
          <>
            Já tem conta?{" "}
            <Link href="/login" className="font-medium text-emerald-700 hover:underline">
              Entrar
            </Link>
          </>
        ) : (
          <>
            Ainda não tem conta?{" "}
            <Link href="/cadastro" className="font-medium text-emerald-700 hover:underline">
              Criar conta
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
