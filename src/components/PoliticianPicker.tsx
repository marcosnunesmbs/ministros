"use client";

import { useEffect, useRef, useState } from "react";
import { searchPoliticiansAction } from "@/app/actions/team";
import { UFS } from "@/data/ufs";
import { PartySelect } from "./PartySelect";
import { normalizeName } from "@/lib/normalize";
import type { PoliticianDTO } from "@/lib/types";
import { Avatar, CommunityTag, politicianMeta } from "./PoliticianBadge";

interface Props {
  /** politicianId -> nome do ministério onde já está escalado (exceto o atual) */
  usedElsewhere: Record<string, string>;
  currentId?: string;
  onSelect: (p: PoliticianDTO) => Promise<string | null>;
  onSuggest: (input: { name: string; party?: string; uf?: string; photoUrl?: string }) => Promise<string | null>;
  onCancel: () => void;
}


export function PoliticianPicker({ usedElsewhere, currentId, onSelect, onSuggest, onCancel }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PoliticianDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [party, setParty] = useState("");
  const [uf, setUf] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const reqId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const id = ++reqId.current;
    setLoading(true);
    const t = setTimeout(async () => {
      const r = await searchPoliticiansAction(query);
      if (id === reqId.current) {
        setResults(r);
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  const trimmed = query.replace(/\s+/g, " ").trim();
  const exactMatch = results.some((r) => normalizeName(r.name) === normalizeName(trimmed));
  const canSuggest = trimmed.length >= 3 && !exactMatch && !loading;

  async function pick(p: PoliticianDTO) {
    if (busy || usedElsewhere[p.id]) return;
    setBusy(true);
    setError(null);
    const err = await onSelect(p);
    setBusy(false);
    if (err) setError(err);
  }

  async function submitSuggestion(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await onSuggest({
      name: trimmed,
      party: party || undefined,
      uf: uf || undefined,
      photoUrl: photoUrl.trim() || undefined,
    });
    setBusy(false);
    if (err) setError(err);
  }

  if (suggesting) {
    return (
      <form onSubmit={submitSuggestion} className="space-y-3">
        <p className="text-sm">
          Adicionar <strong>{trimmed}</strong> ao catálogo
        </p>
        <div className="flex gap-2">
          <PartySelect
            value={party}
            onChange={(e) => setParty(e.target.value)}
            emptyLabel="Partido (opcional)"
            aria-label="Partido"
            className="min-w-0 flex-1 rounded-md border border-stone-300 px-2 py-1.5 text-sm"
          />
          <select
            value={uf}
            onChange={(e) => setUf(e.target.value)}
            className="rounded-md border border-stone-300 px-2 py-1.5 text-sm"
            aria-label="UF"
          >
            <option value="">UF</option>
            {UFS.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </div>
        <input
          type="url"
          value={photoUrl}
          onChange={(e) => setPhotoUrl(e.target.value)}
          placeholder="URL da foto (opcional) — https://…"
          maxLength={500}
          className="block w-full rounded-md border border-stone-300 px-2 py-1.5 text-sm"
        />
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button
            disabled={busy}
            className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {busy ? "Salvando…" : "Adicionar e escalar"}
          </button>
          <button
            type="button"
            onClick={() => setSuggesting(false)}
            className="rounded-md px-3 py-1.5 text-sm text-stone-600 hover:bg-stone-100"
          >
            Voltar
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onCancel();
            if (e.key === "Enter") {
              e.preventDefault();
              const first = results.find((r) => !usedElsewhere[r.id]);
              if (first) pick(first);
              else if (canSuggest) setSuggesting(true);
            }
          }}
          placeholder="Buscar por nome…"
          maxLength={80}
          className="min-w-0 flex-1 rounded-md border border-stone-300 px-3 py-1.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
        />
        <button onClick={onCancel} className="rounded-md px-2 text-sm text-stone-500 hover:bg-stone-100">
          Cancelar
        </button>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <ul className="max-h-60 overflow-y-auto rounded-md border border-stone-200 bg-white text-sm" role="listbox">
        {loading && results.length === 0 && <li className="px-3 py-2 text-stone-500">Buscando…</li>}
        {!loading && results.length === 0 && (
          <li className="px-3 py-2 text-stone-500">Ninguém encontrado com esse nome.</li>
        )}
        {results.map((p) => {
          const usedIn = usedElsewhere[p.id];
          const selected = p.id === currentId;
          return (
            <li key={p.id}>
              <button
                type="button"
                disabled={!!usedIn || busy}
                onClick={() => pick(p)}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent ${selected ? "bg-emerald-50" : ""}`}
              >
                <Avatar name={p.name} photoUrl={p.photoUrl} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-medium">{p.name}</span>
                    {p.source === "user" && <CommunityTag />}
                  </span>
                  <span className="block truncate text-xs text-stone-500">
                    {usedIn ? `Já escalado em ${usedIn}` : politicianMeta(p) || " "}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {canSuggest && (
          <li className="border-t border-stone-100">
            <button
              type="button"
              onClick={() => setSuggesting(true)}
              className="w-full px-3 py-2 text-left font-medium text-emerald-700 hover:bg-emerald-50"
            >
              + Adicionar “{trimmed}”
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
