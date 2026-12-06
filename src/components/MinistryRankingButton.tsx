"use client";

import { useEffect, useRef, useState } from "react";
import { getMinistryRankingAction, type MinistryRankingFull } from "@/app/actions/ranking";
import { CommunityTag, politicianMeta } from "./PoliticianBadge";
import { PoliticianPhotoButton } from "./PoliticianPhotoButton";

interface Props {
  slug: string;
  ministryName: string;
  distinct: number;
}

/** Botão "ver todos" do card de ranking: abre um modal com todas as figuras escaladas no ministério. */
export function MinistryRankingButton({ slug, ministryName, distinct }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 w-full rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-medium text-emerald-800 transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
      >
        Ver todos os {distinct} nomes
      </button>
      {open && <MinistryRankingModal slug={slug} ministryName={ministryName} onClose={() => setOpen(false)} />}
    </>
  );
}

function MinistryRankingModal({
  slug,
  ministryName,
  onClose,
}: {
  slug: string;
  ministryName: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<MinistryRankingFull | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dlg = ref.current;
    if (dlg && !dlg.open) dlg.showModal();
    let alive = true;
    getMinistryRankingAction(slug)
      .then((res) => {
        if (!alive) return;
        if (res.ok) setData(res.data);
        else setError(res.error);
      })
      .catch(() => alive && setError("Não foi possível carregar o ranking."));
    return () => {
      alive = false;
    };
  }, [slug]);

  return (
    <dialog
      ref={ref}
      // O modal da figura abre dentro deste; o "close" dele propaga até aqui no React — ignora.
      onClose={(e) => e.target === e.currentTarget && onClose()}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      aria-labelledby={`ranking-modal-${slug}`}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-stone-900/50"
    >
      <div className="relative flex max-h-[85vh] flex-col p-6">
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label="Fechar"
          className="absolute right-3 top-3 rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
        >
          <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
            <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>

        <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">Ranking completo</p>
        <h2 id={`ranking-modal-${slug}`} className="mt-1 pr-8 text-xl font-bold text-balance">
          {ministryName}
        </h2>
        {data && (
          <p className="mt-1 text-sm text-stone-500">
            {data.entries.length} {data.entries.length === 1 ? "nome" : "nomes"} · {data.total} votos
          </p>
        )}

        <div className="mt-5 min-h-0 flex-1 overflow-y-auto pr-1">
          {error ? (
            <p className="text-center text-sm text-red-700">{error}</p>
          ) : !data ? (
            <div className="space-y-3" aria-busy="true" aria-label="Carregando ranking">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <div className="h-10 w-10 animate-pulse rounded-full bg-stone-100" />
                  <div className="h-3 flex-1 animate-pulse rounded bg-stone-100" />
                </div>
              ))}
            </div>
          ) : data.entries.length === 0 ? (
            <p className="text-center text-sm text-stone-500">Ninguém escalado ainda.</p>
          ) : (
            <ol className="space-y-2.5">
              {data.entries.map((e, i) => {
                const pct = data.total ? Math.round((e.count / data.total) * 100) : 0;
                return (
                  <li key={e.politician.id} className="flex items-center gap-2.5">
                    <span className="w-5 shrink-0 text-center text-xs text-stone-400 tabular-nums">{i + 1}</span>
                    <PoliticianPhotoButton
                      id={e.politician.id}
                      name={e.politician.name}
                      photoUrl={e.politician.photoUrl}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className={`truncate ${i === 0 ? "font-semibold" : ""}`} title={e.politician.name}>
                            {e.politician.name}
                          </span>
                          {e.politician.source === "user" && <CommunityTag />}
                          <span className="hidden truncate text-xs text-stone-400 sm:inline">
                            {politicianMeta(e.politician)}
                          </span>
                        </span>
                        <span className="shrink-0 tabular-nums text-stone-600">
                          {pct}%<span className="ml-1 text-xs text-stone-400">({e.count})</span>
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100">
                        <div
                          className={`h-full rounded-full ${i === 0 ? "bg-emerald-600" : "bg-emerald-300"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </dialog>
  );
}
