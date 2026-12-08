import type { TermsVersion } from "@/lib/legal";

/** Resumo do que mudou em cada versão dos termos (da mais antiga para a mais nova). */
export function TermsChanges({ versions }: { versions: TermsVersion[] }) {
  return (
    <div className="space-y-3">
      {versions.map((v) => (
        <div key={v.version}>
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Versão de {v.label}</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm marker:text-emerald-700">
            {v.changes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
