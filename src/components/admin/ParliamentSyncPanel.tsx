"use client";

import { useState, useTransition } from "react";
import { adminRefreshParliamentAction } from "@/app/actions/admin";

interface Props {
  status: { chamber: "camara" | "senado"; count: number; fetchedAt: string | null }[];
}

const NAME = { camara: "Câmara (deputados federais)", senado: "Senado (senadores)" } as const;

function when(iso: string | null): string {
  if (!iso) return "nunca baixada";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(
    new Date(iso),
  );
}

/** Situação do cache da Câmara/Senado e botão para baixar de novo e atualizar o catálogo. */
export function ParliamentSyncPanel({ status }: Props) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  function run() {
    setResult(null);
    start(async () => {
      const res = await adminRefreshParliamentAction();
      setResult(res.ok ? { ok: true, text: res.message ?? "Atualizado." } : { ok: false, text: res.error });
    });
  }

  return (
    <section className="rounded-xl border border-stone-200 bg-white p-5" aria-labelledby="parl-sync-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="parl-sync-title" className="font-semibold">
            Dados abertos da Câmara e do Senado
          </h2>
          <p className="mt-0.5 max-w-xl text-sm text-stone-600">
            As listas de parlamentares em exercício ficam salvas no banco e são renovadas sozinhas a cada 6 h. O botão
            baixa agora e atualiza partido, estado, cargo e foto de quem já está no catálogo. Fotos colocadas à mão e
            nomes não são alterados.
          </p>
        </div>
        <button
          type="button"
          onClick={run}
          disabled={pending}
          className="shrink-0 rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {pending ? "Atualizando…" : "Atualizar agora"}
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
        {status.map((s) => (
          <div key={s.chamber} className="rounded-lg bg-stone-50 px-3 py-2">
            <dt className="text-stone-500">{NAME[s.chamber]}</dt>
            <dd className="font-medium">
              {s.count > 0 ? `${s.count} parlamentares` : "sem dados"} · {when(s.fetchedAt)}
            </dd>
          </div>
        ))}
      </dl>

      <div aria-live="polite">
        {result && (
          <p className={`mt-3 text-sm ${result.ok ? "text-emerald-700" : "text-red-600"}`}>{result.text}</p>
        )}
      </div>
    </section>
  );
}
