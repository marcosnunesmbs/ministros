"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { adminMergePoliticiansAction, adminSearchMergeCandidatesAction, type MergeCandidate } from "@/app/actions/admin";
import type { PoliticianDTO } from "@/lib/types";
import { Avatar } from "../Avatar";

const times = (n: number) => (n === 1 ? "1 time" : `${n} times`);

/**
 * Mescla duplicatas na figura `target`: o admin busca as outras versões do mesmo nome, marca quais
 * são a mesma pessoa e confirma. A `target` fica; as marcadas somem e os times passam a escalar a `target`.
 */
export function MergePoliticianPanel({ target, usage, onClose }: { target: PoliticianDTO; usage: number; onClose: () => void }) {
  const [query, setQuery] = useState(target.name.split(" ").slice(-1)[0] ?? "");
  const [results, setResults] = useState<MergeCandidate[]>([]);
  const [selected, setSelected] = useState<Map<string, MergeCandidate>>(new Map());
  const [searching, setSearching] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const seq = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const my = ++seq.current;
    setSearching(true);
    const t = setTimeout(async () => {
      const r = await adminSearchMergeCandidatesAction(target.id, q);
      if (my === seq.current) {
        setResults(r);
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, target.id]);

  function toggle(c: MergeCandidate) {
    setConfirming(false);
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(c.id)) next.delete(c.id);
      else next.set(c.id, c);
      return next;
    });
  }

  function merge() {
    setError(null);
    startTransition(async () => {
      const res = await adminMergePoliticiansAction(target.id, [...selected.keys()]);
      if (res.ok) {
        setDone(res.message ?? "Mesclado.");
        setSelected(new Map());
        setConfirming(false);
      } else setError(res.error);
    });
  }

  const chosen = [...selected.values()];
  const affected = chosen.reduce((a, c) => a + c.usage, 0);

  return (
    <div className="w-full rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-stone-900">Mesclar outras figuras em “{target.name}”</p>
          <p className="mt-0.5 text-xs text-stone-600">
            Marque os cadastros que são a mesma pessoa. “{target.name}” fica como a única; os marcados são excluídos e os
            times que os escalaram passam a escalar “{target.name}”. Os nomes antigos continuam levando a ela na busca.
          </p>
        </div>
        <button type="button" onClick={onClose} className="shrink-0 rounded-md px-2 py-1 text-stone-600 hover:bg-stone-100">
          Fechar
        </button>
      </div>

      {done ? (
        <p role="status" className="mt-3 font-medium text-emerald-800">
          {done}
        </p>
      ) : (
        <>
          <label className="mt-3 block">
            <span className="sr-only">Buscar figura para mesclar</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar pelo nome da duplicata…"
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-1.5"
              autoFocus
            />
          </label>

          <ul className="mt-2 max-h-72 divide-y divide-stone-100 overflow-y-auto rounded-md border border-stone-200 bg-white">
            {searching && results.length === 0 && <li className="px-3 py-2 text-stone-500">Buscando…</li>}
            {!searching && query.trim().length >= 2 && results.length === 0 && (
              <li className="px-3 py-2 text-stone-500">Nenhuma outra figura com esse nome.</li>
            )}
            {results.map((c) => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-stone-50">
                  <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c)} className="accent-emerald-700" />
                  <Avatar name={c.name} photoUrl={c.photoUrl} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.name}</span>
                    <span className="block truncate text-xs text-stone-500">
                      {[c.party, c.uf, c.office].filter(Boolean).join(" · ") || "sem partido/UF"} · em {times(c.usage)}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>

          {chosen.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {confirming ? (
                <>
                  <span className="text-stone-800">
                    Excluir {chosen.map((c) => `“${c.name}”`).join(", ")} e passar {times(affected)} para “{target.name}”
                    (hoje em {times(usage)})? Não dá para desfazer.
                  </span>
                  <button
                    type="button"
                    onClick={merge}
                    disabled={pending}
                    className="rounded-md bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {pending ? "Mesclando…" : "Mesclar"}
                  </button>
                  <button type="button" onClick={() => setConfirming(false)} className="rounded-md px-2 py-1.5 text-stone-600 hover:bg-stone-100">
                    Não
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="rounded-md bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
                >
                  Mesclar {chosen.length} {chosen.length === 1 ? "figura" : "figuras"} em “{target.name}”
                </button>
              )}
            </div>
          )}
          {error && <p className="mt-2 text-red-600">{error}</p>}
        </>
      )}
    </div>
  );
}
