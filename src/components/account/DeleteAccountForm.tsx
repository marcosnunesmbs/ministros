"use client";

import { useActionState, useState } from "react";
import { deleteAccountAction, type FormState } from "@/app/actions/account";
import { FieldError, FormMessage, inputClass } from "./ui";

/** Exclusão da conta: pede a senha e a palavra EXCLUIR, para não acontecer por engano. */
export function DeleteAccountForm() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccountAction, {});

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border border-red-300 px-4 py-2.5 font-medium text-red-700 hover:bg-red-50"
      >
        Excluir minha conta
      </button>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-medium">
        Sua senha
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
        <FieldError message={state.fieldErrors?.password} />
      </label>
      <label className="block text-sm font-medium">
        Digite <strong>EXCLUIR</strong> para confirmar
        <input name="confirmation" autoComplete="off" required className={inputClass} />
        <FieldError message={state.fieldErrors?.confirmation} />
      </label>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-2">
        <button
          disabled={pending}
          className="rounded-lg bg-red-600 px-4 py-2.5 font-medium text-white hover:bg-red-700 disabled:opacity-60"
        >
          {pending ? "Excluindo…" : "Excluir definitivamente"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg px-4 py-2.5 text-stone-600 hover:bg-stone-100"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
