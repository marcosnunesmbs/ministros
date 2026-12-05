"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  addParliamentarianAction,
  savePickAction,
  searchDirectoryAction,
  type DirectoryCandidate,
  type DirectorySearchResult,
} from "@/app/actions/team";
import { MINISTRIES, MINISTRY_AREAS, MINISTRY_BY_SLUG } from "@/data/ministries";
import { UFS } from "@/data/ufs";
import type { PoliticianDTO } from "@/lib/types";
import { Avatar, CommunityTag, politicianMeta } from "./PoliticianBadge";
import { PartySelect } from "./PartySelect";
import { findParty } from "@/data/parties";
import { lulaReact, reactions } from "./lula/events";

interface Props {
  picks: Record<string, PoliticianDTO>;
  /** politicianId -> slug do ministério em que já está escalado */
  usedBy: Record<string, string>;
  onPicked: (slug: string, p: PoliticianDTO) => void;
}

type Row =
  | { kind: "catalog"; key: string; p: PoliticianDTO }
  | { kind: "parliament"; key: string; p: DirectoryCandidate };

const CHAMBER_LABEL = { camara: "Câmara", senado: "Senado" } as const;

/**
 * Busca geral da montagem do time: catálogo + deputados federais e senadores em exercício
 * (dados abertos). Escolhida a figura, a pessoa diz em qual ministério vago quer escalá-la.
 */
export function FigureSearch({ picks, usedBy, onPicked }: Props) {
  const [query, setQuery] = useState("");
  const [uf, setUf] = useState("");
  const [party, setParty] = useState("");
  const [result, setResult] = useState<DirectorySearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const seq = useRef(0);
  const inputId = useId();

  const active = uf !== "" || party !== "" || query.trim().length >= 2;

  useEffect(() => {
    if (!active) {
      setResult(null);
      setLoading(false);
      return;
    }
    const my = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        // Digitar só uma legenda (ex.: "PT") funciona como o filtro de legenda.
        const typedParty = !party ? findParty(query.trim()) : undefined;
        const res = typedParty
          ? await searchDirectoryAction("", uf, typedParty.sigla)
          : await searchDirectoryAction(query, uf, party);
        if (my === seq.current) setResult(res);
      } finally {
        if (my === seq.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query, uf, party, active]);

  const openSlots = useMemo(() => MINISTRIES.filter((m) => !picks[m.slug]), [picks]);

  const rows: Row[] = useMemo(
    () =>
      result
        ? [
            ...result.catalog.map((p) => ({ kind: "catalog" as const, key: `c:${p.id}`, p })),
            ...result.parliament.map((p) => ({ kind: "parliament" as const, key: `p:${p.ref}`, p })),
          ]
        : [],
    [result],
  );

  function handlePicked(slug: string, p: PoliticianDTO) {
    onPicked(slug, p);
    lulaReact(reactions.picked());
    setOpenKey(null);
    setDone(`${p.name} escalado(a) em ${MINISTRY_BY_SLUG[slug]?.name ?? slug}.`);
    // Quem veio dos dados abertos agora está no catálogo: refaz a busca para refletir isso.
    setResult((r) =>
      r && {
        ...r,
        catalog: r.catalog.some((c) => c.id === p.id) ? r.catalog : [p, ...r.catalog],
        parliament: r.parliament.filter((c) => c.name !== p.name),
      },
    );
  }

  return (
    <section aria-labelledby={`${inputId}-title`} className="mb-10 rounded-xl border border-stone-200 bg-white p-4 sm:p-5">
      <h2 id={`${inputId}-title`} className="font-semibold">
        Procurar figuras políticas
      </h2>
      <p className="mt-0.5 text-sm text-stone-600">
        Busque no catálogo e entre os deputados federais e senadores em exercício. Filtre por legenda e/ou estado
        (dá para usar só os filtros, sem nome) e escale direto num ministério vago.
      </p>

      <div className="mt-3 flex flex-col gap-2 md:flex-row">
        <label htmlFor={inputId} className="sr-only">
          Nome
        </label>
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setDone(null);
          }}
          placeholder="Nome ou partido (ex.: Tabata, Randolfe, PT)"
          maxLength={80}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        />
        <label className="sr-only" htmlFor={`${inputId}-party`}>
          Legenda
        </label>
        <PartySelect
          id={`${inputId}-party`}
          value={party}
          onChange={(e) => {
            setParty(e.target.value);
            setDone(null);
          }}
          emptyLabel="Todas as legendas"
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 md:w-56"
        />
        <label className="sr-only" htmlFor={`${inputId}-uf`}>
          Estado
        </label>
        <select
          id={`${inputId}-uf`}
          value={uf}
          onChange={(e) => {
            setUf(e.target.value);
            setDone(null);
          }}
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 md:w-44"
        >
          <option value="">Todos os estados</option>
          {UFS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </div>

      <div aria-live="polite" className="mt-2 min-h-5 text-sm">
        {done && <p className="font-medium text-emerald-700">{done}</p>}
        {!done && loading && <p className="text-stone-500">Buscando…</p>}
        {!done && !loading && result?.unavailable.length ? (
          <p className="text-amber-700">
            {result.unavailable.map((c) => CHAMBER_LABEL[c]).join(" e ")} fora do ar agora; mostrando o que deu para
            buscar.
          </p>
        ) : null}
      </div>

      {active && result && !loading && rows.length === 0 && (
        <p className="mt-1 text-sm text-stone-500">
          Ninguém encontrado. Se a pessoa não é deputada nem senadora, use “Escalar alguém” no card do ministério e sugira o
          nome por lá.
        </p>
      )}

      {rows.length > 0 && !loading && (
        <p className="text-xs text-stone-500">
          {rows.length} {rows.length === 1 ? "resultado" : "resultados"}
          {result && result.catalog.length > 0 && result.parliament.length > 0
            ? ` · ${result.catalog.length} no catálogo, ${result.parliament.length} na Câmara/Senado`
            : ""}
        </p>
      )}
      {rows.length > 0 && (
        <ul className="mt-2 max-h-[28rem] divide-y divide-stone-100 overflow-y-auto rounded-lg border border-stone-100">
          {rows.map((row) => (
            <ResultRow
              key={row.key}
              row={row}
              inTeamAt={row.kind === "catalog" ? usedBy[row.p.id] : undefined}
              open={openKey === row.key}
              onOpen={() => {
                setOpenKey(row.key);
                setDone(null);
              }}
              onClose={() => setOpenKey(null)}
              openSlots={openSlots}
              onPicked={handlePicked}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ResultRow({
  row,
  inTeamAt,
  open,
  onOpen,
  onClose,
  openSlots,
  onPicked,
}: {
  row: Row;
  inTeamAt?: string;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  openSlots: typeof MINISTRIES;
  onPicked: (slug: string, p: PoliticianDTO) => void;
}) {
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p = row.p;
  const office = row.p.office;

  async function confirm() {
    if (!slug) return setError("Escolha o ministério.");
    setBusy(true);
    setError(null);
    try {
      if (row.kind === "catalog") {
        const res = await savePickAction(slug, row.p.id);
        if (!res.ok) return setError(res.error);
        onPicked(slug, row.p);
      } else {
        const res = await addParliamentarianAction(slug, row.p.ref);
        if (!res.ok) return setError(res.error);
        onPicked(slug, res.data);
      }
      setSlug("");
    } catch {
      setError("Não foi possível salvar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="p-3">
      <div className="flex items-center gap-3">
        <Avatar name={p.name} photoUrl={p.photoUrl} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5">
            <span className="truncate font-medium">{p.name}</span>
            {row.kind === "catalog" && row.p.source === "user" && <CommunityTag />}
          </p>
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-stone-500">
            <span>{politicianMeta(p) || "sem partido/UF"}</span>
            {office && <span>· {office}</span>}
            {row.kind === "parliament" && (
              <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-sky-800">
                {CHAMBER_LABEL[row.p.chamber]} · novo
              </span>
            )}
          </p>
        </div>
        {inTeamAt ? (
          <span className="shrink-0 text-right text-xs text-stone-500">
            no seu time:
            <br />
            <span className="font-medium text-stone-700">{MINISTRY_BY_SLUG[inTeamAt]?.name ?? inTeamAt}</span>
          </span>
        ) : !open ? (
          <button
            type="button"
            onClick={onOpen}
            disabled={openSlots.length === 0}
            title={openSlots.length === 0 ? "Todos os ministérios já estão preenchidos" : undefined}
            className="shrink-0 rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {row.kind === "parliament" ? "Sugerir" : "Escalar"}
          </button>
        ) : null}
      </div>

      {open && !inTeamAt && (
        <div className="mt-3 rounded-lg bg-emerald-50/60 p-3">
          <label className="block text-sm font-medium text-stone-700" htmlFor={`slot-${row.key}`}>
            Em qual ministério?
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <select
              id={`slot-${row.key}`}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              autoFocus
            >
              <option value="">Escolha um ministério vago…</option>
              {MINISTRY_AREAS.map((area) => {
                const slots = openSlots.filter((m) => m.area === area);
                return slots.length ? (
                  <optgroup key={area} label={area}>
                    {slots.map((m) => (
                      <option key={m.slug} value={m.slug}>
                        {m.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null;
              })}
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={confirm}
                disabled={busy}
                className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {busy ? "Salvando…" : row.kind === "parliament" ? "Cadastrar e escalar" : "Escalar"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  onClose();
                }}
                className="rounded-md px-3 py-2 text-sm text-stone-600 hover:bg-stone-100"
              >
                Cancelar
              </button>
            </div>
          </div>
          {row.kind === "parliament" && (
            <p className="mt-2 text-xs text-stone-500">
              Nome, partido, estado e foto vêm dos dados abertos da {CHAMBER_LABEL[row.p.chamber]}.
            </p>
          )}
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </div>
      )}
    </li>
  );
}
