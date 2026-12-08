"use client";

import { useState, useTransition } from "react";
import { adminDeletePoliticianAction, adminUpdatePoliticianAction } from "@/app/actions/admin";
import type { PoliticianDTO } from "@/lib/types";
import { PoliticianModal, PoliticianPhotoButton } from "../PoliticianPhotoButton";
import { PoliticianFields } from "./PoliticianFields";
import { MergePoliticianPanel } from "./MergePoliticianPanel";

const SOURCE_LABEL: Record<PoliticianDTO["source"], { text: string; cls: string }> = {
  seed: { text: "catálogo", cls: "bg-stone-100 text-stone-600" },
  admin: { text: "admin", cls: "bg-emerald-100 text-emerald-800" },
  user: { text: "sugerido", cls: "bg-amber-100 text-amber-800" },
};

interface RowProps {
  politician: PoliticianDTO;
  usage: number;
  /** Ministério em que a figura é mais escalada (se estiver em algum time). */
  topMinistry?: { name: string; count: number };
}

export function PoliticianRow({ politician: p, usage, topMinistry }: RowProps) {
  const [mode, setMode] = useState<"view" | "edit" | "confirmDelete" | "merge">("view");
  const [statsOpen, setStatsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const source = SOURCE_LABEL[p.source];

  function save(fd: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await adminUpdatePoliticianAction(p.id, fd);
      if (res.ok) setMode("view");
      else setError(res.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const res = await adminDeletePoliticianAction(p.id);
      if (!res.ok) setError(res.error);
    });
  }

  if (mode === "edit") {
    return (
      <li className="bg-emerald-50/40 p-4">
        <form action={save}>
          <PoliticianFields defaults={p} />
          <div className="mt-3 flex items-center gap-2">
            <button
              disabled={pending}
              className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {pending ? "Salvando…" : "Salvar"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("view");
                setError(null);
              }}
              className="rounded-md px-3 py-1.5 text-sm text-stone-600 hover:bg-stone-100"
            >
              Cancelar
            </button>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <PoliticianPhotoButton id={p.id} name={p.name} photoUrl={p.photoUrl} size="md" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2">
          <span className="truncate font-medium">{p.name}</span>
          <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${source.cls}`}>
            {source.text}
          </span>
        </p>
        <p className="truncate text-xs text-stone-500">
          {[p.party, p.uf].filter(Boolean).join(" · ") || "sem partido/UF"}
          {" · "}
          {usage === 1 ? "em 1 time" : `em ${usage} times`}
          {topMinistry && ` · mais em ${topMinistry.name} (${topMinistry.count})`}
          {!p.photoUrl && " · sem foto"}
        </p>
      </div>

      {mode === "confirmDelete" ? (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-red-700">
            Excluir{usage > 0 ? ` e remover de ${usage} time(s)` : ""}?
          </span>
          <button
            onClick={remove}
            disabled={pending}
            className="rounded-md bg-red-600 px-3 py-1 font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            {pending ? "Excluindo…" : "Excluir"}
          </button>
          <button onClick={() => setMode("view")} className="rounded-md px-2 py-1 text-stone-600 hover:bg-stone-100">
            Não
          </button>
        </div>
      ) : (
        <div className="flex gap-1 text-sm">
          <button onClick={() => setStatsOpen(true)} className="rounded-md px-2.5 py-1 text-stone-600 hover:bg-stone-100">
            Estatísticas
          </button>
          <button onClick={() => setMode("edit")} className="rounded-md px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-50">
            Editar
          </button>
          <button
            onClick={() => setMode(mode === "merge" ? "view" : "merge")}
            aria-expanded={mode === "merge"}
            title="Juntar cadastros duplicados da mesma pessoa nesta figura"
            className="rounded-md px-2.5 py-1 text-stone-600 hover:bg-stone-100"
          >
            Mesclar
          </button>
          <button onClick={() => setMode("confirmDelete")} className="rounded-md px-2.5 py-1 text-stone-500 hover:bg-red-50 hover:text-red-700">
            Excluir
          </button>
        </div>
      )}
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
      {mode === "merge" && <MergePoliticianPanel target={p} usage={usage} onClose={() => setMode("view")} />}
      {statsOpen && (
        <PoliticianModal id={p.id} fallbackName={p.name} fallbackPhoto={p.photoUrl} onClose={() => setStatsOpen(false)} />
      )}
    </li>
  );
}
