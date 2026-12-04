"use client";

import { useActionState, useEffect, useRef } from "react";
import { changePasswordAction, type FormState } from "@/app/actions/account";
import { FieldError, FormMessage, buttonClass, inputClass } from "./ui";

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState<FormState, FormData>(changePasswordAction, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4" noValidate>
      <label className="block text-sm font-medium">
        Senha atual
        <input name="currentPassword" type="password" autoComplete="current-password" required className={inputClass} />
        <FieldError message={state.fieldErrors?.currentPassword} />
      </label>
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

      <FormMessage error={state.error} message={state.message} />

      <button disabled={pending} className={buttonClass}>
        {pending ? "Salvando…" : "Alterar senha"}
      </button>
    </form>
  );
}
