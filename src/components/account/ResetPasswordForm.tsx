"use client";

import { useActionState } from "react";
import { resetPasswordAction, type FormState } from "@/app/actions/account";
import { FieldError, FormMessage, buttonClass, inputClass } from "./ui";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(resetPasswordAction, {});

  return (
    <form action={formAction} className="mt-8 space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <label className="block text-sm font-medium">
        Nova senha
        <input name="password" type="password" autoComplete="new-password" required minLength={8} className={inputClass} />
        <FieldError message={state.fieldErrors?.password} />
      </label>
      <label className="block text-sm font-medium">
        Confirmar nova senha
        <input name="confirmPassword" type="password" autoComplete="new-password" required className={inputClass} />
        <FieldError message={state.fieldErrors?.confirmPassword} />
      </label>

      <FormMessage error={state.error} />

      <button disabled={pending} className={`w-full ${buttonClass}`}>
        {pending ? "Salvando…" : "Salvar nova senha"}
      </button>
    </form>
  );
}
