"use client";

import { useEffect, useRef, useState } from "react";
import { getPoliticianDetailsAction, type PoliticianDetails } from "@/app/actions/politicianStats";
import { Avatar } from "./Avatar";

interface Props {
  id: string;
  name: string;
  photoUrl?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

/** Foto clicável: abre um modal com os dados da figura e onde ela é mais escalada. */
export function PoliticianPhotoButton({ id, name, photoUrl, size = "xl" }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Ver detalhes de ${name}`}
        title={`Ver detalhes de ${name}`}
        className="shrink-0 rounded-full outline-none transition hover:ring-4 hover:ring-amber-200 focus-visible:ring-4 focus-visible:ring-amber-300"
      >
        <Avatar name={name} photoUrl={photoUrl} size={size} />
      </button>
      {open && <PoliticianModal id={id} fallbackName={name} fallbackPhoto={photoUrl} onClose={() => setOpen(false)} />}
    </>
  );
}

const pessoas = (n: number) => `${n.toLocaleString("pt-BR")} ${n === 1 ? "pessoa" : "pessoas"}`;

export function PoliticianModal({
  id,
  fallbackName,
  fallbackPhoto,
  onClose,
}: {
  id: string;
  fallbackName: string;
  fallbackPhoto?: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<PoliticianDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dlg = ref.current;
    if (dlg && !dlg.open) dlg.showModal();
    let alive = true;
    getPoliticianDetailsAction(id)
      .then((res) => {
        if (!alive) return;
        if (res.ok) setData(res.data);
        else setError(res.error);
      })
      .catch(() => alive && setError("Não foi possível carregar os dados."));
    return () => {
      alive = false;
    };
  }, [id]);

  const p = data?.politician;
  const name = p?.name ?? fallbackName;
  const max = data?.byMinistry[0]?.count ?? 0;
  const share = data && data.teamCount > 0 ? Math.round((data.totalTeams / data.teamCount) * 100) : 0;

  return (
    <dialog
      ref={ref}
      // No React o "close" de um <dialog> aninhado propaga para os ancestrais; só reage ao próprio.
      onClose={(e) => e.target === e.currentTarget && onClose()}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      aria-labelledby="pol-modal-title"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-stone-900/50"
    >
      <div className="relative p-6">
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

        <div className="flex flex-col items-center text-center">
          <Avatar name={name} photoUrl={p?.photoUrl ?? fallbackPhoto} size="2xl" />
          <h2 id="pol-modal-title" className="mt-4 text-xl font-bold text-balance">
            {name}
          </h2>
          <dl className="mt-2 flex flex-wrap justify-center gap-2 text-sm">
            <div className="rounded-full bg-stone-100 px-3 py-1">
              <dt className="sr-only">Partido</dt>
              <dd>{p ? p.party || "Sem partido" : "…"}</dd>
            </div>
            <div className="rounded-full bg-stone-100 px-3 py-1">
              <dt className="sr-only">Estado</dt>
              <dd>{p ? p.uf || "UF não informada" : "…"}</dd>
            </div>
            {p?.office && (
              <div className="rounded-full bg-sky-100 px-3 py-1 text-sky-800">
                <dt className="sr-only">Cargo</dt>
                <dd>{p.office}</dd>
              </div>
            )}
            {p?.source === "user" && (
              <div className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
                <dt className="sr-only">Origem</dt>
                <dd>Sugerido pela comunidade</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="mt-6 border-t border-stone-100 pt-5">
          {error ? (
            <p className="text-center text-sm text-red-700">{error}</p>
          ) : !data ? (
            <div className="space-y-2" aria-busy="true" aria-label="Carregando estatísticas">
              <div className="mx-auto h-8 w-24 animate-pulse rounded bg-stone-100" />
              <div className="h-3 animate-pulse rounded bg-stone-100" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-stone-100" />
            </div>
          ) : (
            <>
              <p className="text-center">
                <span className="block text-3xl font-bold tabular-nums text-emerald-800">
                  {data.totalTeams.toLocaleString("pt-BR")}
                </span>
                <span className="text-sm text-stone-600">
                  {data.totalTeams === 1 ? "pessoa escalou" : "pessoas escalaram"}
                  {data.teamCount > 0 && ` · ${share}% dos times`}
                </span>
              </p>

              {data.byMinistry.length > 0 ? (
                <>
                  <h3 className="mt-5 text-xs font-medium uppercase tracking-wide text-stone-500">
                    Onde é mais escolhido
                  </h3>
                  <ol className="mt-2 max-h-60 space-y-2.5 overflow-y-auto pr-1">
                    {data.byMinistry.map((m, i) => (
                      <li key={m.slug}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className={i === 0 ? "font-semibold" : ""}>{m.name}</span>
                          <span className="shrink-0 tabular-nums text-stone-600">{pessoas(m.count)}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100">
                          <div
                            className={`h-full rounded-full ${i === 0 ? "bg-emerald-600" : "bg-emerald-300"}`}
                            style={{ width: `${max ? (m.count / max) * 100 : 0}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="mt-3 text-center text-sm text-stone-500">Ainda ninguém escalou essa figura.</p>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
