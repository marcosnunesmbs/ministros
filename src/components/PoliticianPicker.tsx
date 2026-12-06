"use client";

import { useEffect, useRef, useState } from "react";
import { searchDirectoryAction, searchPoliticiansAction, type DirectoryCandidate } from "@/app/actions/team";
import { getMinistryTopPicksAction } from "@/app/actions/ranking";
import { UFS } from "@/data/ufs";
import { findParty } from "@/data/parties";
import { PartySelect } from "./PartySelect";
import { normalizeName } from "@/lib/normalize";
import type { PoliticianDTO } from "@/lib/types";
import { Avatar, CommunityTag, politicianMeta } from "./PoliticianBadge";

interface Props {
  /** Ministério sendo escalado — usado para sugerir primeiro os mais escalados nele. */
  ministrySlug: string;
  /** politicianId -> nome do ministério onde já está escalado (exceto o atual) */
  usedElsewhere: Record<string, string>;
  currentId?: string;
  onSelect: (p: PoliticianDTO) => Promise<string | null>;
  onSuggest: (input: { name: string; party?: string; uf?: string; photoUrl?: string }) => Promise<string | null>;
  /** Cadastra um deputado/senador dos dados abertos e escala neste ministério. */
  onSelectParliamentarian: (ref: string) => Promise<string | null>;
  onCancel: () => void;
}

const CHAMBER_LABEL = { camara: "Câmara", senado: "Senado" } as const;


export function PoliticianPicker({ ministrySlug, usedElsewhere, currentId, onSelect, onSuggest, onSelectParliamentarian, onCancel }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PoliticianDTO[]>([]);
  const [external, setExternal] = useState<DirectoryCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [party, setParty] = useState("");
  const [uf, setUf] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [suggestName, setSuggestName] = useState("");
  const reqId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const [topPicks, setTopPicks] = useState<PoliticianDTO[]>([]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    let alive = true;
    getMinistryTopPicksAction(ministrySlug)
      .then((r) => alive && setTopPicks(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ministrySlug]);

  useEffect(() => {
    const id = ++reqId.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        // Se o texto é exatamente uma legenda (ex.: "PT", "psol", "Partido Novo"), vira filtro por partido;
        // senão, com 2+ letras busca por nome. Nos dois casos inclui deputados e senadores (dados abertos).
        const partyOnly = findParty(query.trim());
        if (partyOnly || query.trim().length >= 2) {
          const r = partyOnly ? await searchDirectoryAction("", "", partyOnly.sigla) : await searchDirectoryAction(query);
          if (id !== reqId.current) return;
          setResults(r.catalog);
          setExternal(r.parliament);
        } else {
          const r = await searchPoliticiansAction(query);
          if (id !== reqId.current) return;
          setResults(r);
          setExternal([]);
        }
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const trimmed = query.replace(/\s+/g, " ").trim();
  const exactMatch = [...results, ...external].some((r) => normalizeName(r.name) === normalizeName(trimmed));
  const partyQuery = findParty(trimmed);
  const canSuggest = trimmed.length >= 3 && !exactMatch && !partyQuery && !loading;

  // Com a busca vazia, os mais escalados neste ministério vêm primeiro, e saem da lista geral para não repetir.
  const showTop = trimmed === "" && topPicks.length > 0;
  const topIds = new Set(showTop ? topPicks.map((p) => p.id) : []);
  const rest = results.filter((p) => !topIds.has(p.id));
  const ordered = showTop ? [...topPicks, ...rest] : results;

  async function pick(p: PoliticianDTO) {
    if (busy || usedElsewhere[p.id]) return;
    setBusy(true);
    setError(null);
    const err = await onSelect(p);
    setBusy(false);
    if (err) setError(err);
  }

  function openSuggest() {
    setSuggestName(trimmed);
    setError(null);
    setSuggesting(true);
  }

  async function pickExternal(c: DirectoryCandidate) {
    if (busy) return;
    setBusy(true);
    setError(null);
    const err = await onSelectParliamentarian(c.ref);
    setBusy(false);
    if (err) setError(err);
  }

  async function submitSuggestion(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const name = suggestName.replace(/\s+/g, " ").trim();
    if (name.length < 3) {
      setBusy(false);
      setError("Digite o nome completo (pelo menos 3 letras).");
      return;
    }
    const err = await onSuggest({
      name,
      party: party || undefined,
      uf: uf || undefined,
      photoUrl: photoUrl.trim() || undefined,
    });
    setBusy(false);
    if (err) setError(err);
  }

  function renderRow(p: PoliticianDTO) {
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
  }

  if (suggesting) {
    return (
      <form onSubmit={submitSuggestion} className="space-y-3">
        <p className="text-sm font-medium">Adicionar ao catálogo</p>
        <input
          value={suggestName}
          onChange={(e) => setSuggestName(e.target.value)}
          placeholder="Nome"
          aria-label="Nome"
          maxLength={80}
          required
          autoFocus
          className="block w-full rounded-md border border-stone-300 px-2 py-1.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
        />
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
              const first = ordered.find((r) => !usedElsewhere[r.id]);
              if (first) pick(first);
              else if (external[0]) pickExternal(external[0]);
              else if (canSuggest) openSuggest();
            }
          }}
          placeholder="Buscar por nome ou partido…"
          maxLength={80}
          className="min-w-0 flex-1 rounded-md border border-stone-300 px-3 py-1.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
        />
        <button onClick={onCancel} className="rounded-md px-2 text-sm text-stone-500 hover:bg-stone-100">
          Cancelar
        </button>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <ul className="max-h-60 overflow-y-auto rounded-md border border-stone-200 bg-white text-sm" role="listbox">
        {showTop && (
          <li className="bg-amber-50 px-3 py-1 text-[11px] font-medium uppercase tracking-wide text-amber-800">
            Mais escalados aqui
          </li>
        )}
        {showTop && topPicks.map((p) => renderRow(p))}
        {showTop && rest.length > 0 && (
          <li className="border-t border-stone-100 bg-stone-50 px-3 py-1 text-[11px] font-medium uppercase tracking-wide text-stone-500">
            Outros nomes
          </li>
        )}
        {loading && ordered.length === 0 && <li className="px-3 py-2 text-stone-500">Buscando…</li>}
        {partyQuery && !loading && (results.length > 0 || external.length > 0) && (
          <li className="bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
            Filtrando pela legenda <strong>{partyQuery.sigla}</strong> — {partyQuery.nome}
          </li>
        )}
        {!loading && ordered.length === 0 && external.length === 0 && (
          <li className="px-3 py-2 text-stone-500">
            {partyQuery ? `Ninguém da legenda ${partyQuery.sigla} encontrado.` : "Ninguém encontrado com esse nome."}
          </li>
        )}
        {(showTop ? rest : results).map((p) => renderRow(p))}
        {external.length > 0 && (
          <li className="border-t border-stone-100 bg-stone-50 px-3 py-1 text-[11px] font-medium uppercase tracking-wide text-stone-500">
            Na Câmara e no Senado
          </li>
        )}
        {external.map((c) => (
          <li key={c.ref}>
            <button
              type="button"
              disabled={busy}
              onClick={() => pickExternal(c)}
              className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-emerald-50 disabled:opacity-50"
            >
              <Avatar name={c.name} photoUrl={c.photoUrl} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate font-medium">{c.name}</span>
                  <span className="shrink-0 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-sky-800">
                    {CHAMBER_LABEL[c.chamber]}
                  </span>
                </span>
                <span className="block truncate text-xs text-stone-500">
                  {[politicianMeta(c), c.office].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="shrink-0 text-xs font-medium text-emerald-700">Sugerir</span>
            </button>
          </li>
        ))}
        {canSuggest && (
          <li className="border-t border-stone-100">
            <button
              type="button"
              onClick={() => openSuggest()}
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
