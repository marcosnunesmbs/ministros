"use client";

import { useActionState } from "react";
import { acceptTermsAction, acceptTermsByLinkAction, type FormState } from "@/app/actions/account";
import { TermsCheckbox } from "./TermsCheckbox";
import { FormMessage, buttonClass } from "./ui";

/** Aceite dos termos: logado (Minha conta) ou, com `token`, pelo link do e-mail de atualização. */
export function AcceptTermsForm({ token }: { token?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    token ? acceptTermsByLinkAction.bind(null, token) : acceptTermsAction,
    {},
  );
  if (state.ok) return <FormMessage message={state.message} />;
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
