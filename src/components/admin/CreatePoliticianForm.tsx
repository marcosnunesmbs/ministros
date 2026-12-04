"use client";

import { useActionState, useState } from "react";
import { adminCreatePoliticianAction, type AdminActionResult } from "@/app/actions/admin";
import { PoliticianFields } from "./PoliticianFields";

export function CreatePoliticianForm() {
  // Troca a key após sucesso para limpar os campos.
  const [formKey, setFormKey] = useState(0);
  const [state, action, pending] = useActionState(
    async (prev: AdminActionResult | null, fd: FormData) => {
      const res = await adminCreatePoliticianAction(prev, fd);
      if (res.ok) setFormKey((k) => k + 1);
      return res;
    },
    null,
  );

  return (
    <form action={action} className="rounded-xl border border-stone-200 bg-white p-4">
      <h2 className="mb-3 font-semibold">Cadastrar figura política</h2>
      <PoliticianFields key={formKey} />
      <div className="mt-3 flex items-center gap-3">
        <button
          disabled={pending}
          className="rounded-md bg-emerald-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Cadastrar"}
        </button>
        {state && (
          <p role="status" className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-600"}`}>
            {state.ok ? state.message : state.error}
          </p>
        )}
      </div>
    </form>
  );
}
