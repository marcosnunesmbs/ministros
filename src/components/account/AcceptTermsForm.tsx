"use client";

import { useActionState } from "react";
import { acceptTermsAction, type FormState } from "@/app/actions/account";
import { TermsCheckbox } from "./TermsCheckbox";
import { FormMessage, buttonClass } from "./ui";

export function AcceptTermsForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(acceptTermsAction, {});
  return (
    <form action={action} className="space-y-3">
      <TermsCheckbox error={state.fieldErrors?.acceptTerms} />
      <FormMessage error={state.error} message={state.message} />
      <button disabled={pending} className={buttonClass}>
        {pending ? "Salvando…" : "Aceitar e salvar"}
      </button>
    </form>
  );
}
