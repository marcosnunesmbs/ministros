"use client";

import { useActionState } from "react";
import { updateProfileAction, type FormState } from "@/app/actions/account";
import { FieldError, FormMessage, buttonClass, inputClass } from "./ui";

export function ProfileForm({ email, name }: { email: string; name?: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(updateProfileAction, {});

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <label className="block text-sm font-medium">
        E-mail
        <input value={email} disabled className={`${inputClass} bg-stone-100 text-stone-500`} />
      </label>
      <label className="block text-sm font-medium">
        Nome
        <input
          name="name"
          autoComplete="name"
          maxLength={80}
          placeholder="Como você quer ser chamado"
          defaultValue={state.values?.name ?? name ?? ""}
          key={state.values?.name ?? name ?? ""}
          className={inputClass}
        />
        <FieldError message={state.fieldErrors?.name} />
      </label>

      <FormMessage error={state.error} message={state.message} />

      <button disabled={pending} className={buttonClass}>
        {pending ? "Salvando…" : "Salvar nome"}
      </button>
    </form>
  );
}
