"use client";

import { useMemo, useState } from "react";
import { normalizeName } from "@/lib/normalize";
import type { PoliticianDTO } from "@/lib/types";
import { CommunityTag, politicianMeta } from "./PoliticianBadge";
import { PoliticianPhotoButton } from "./PoliticianPhotoButton";

export interface PoliticianRankingRow {
  politician: PoliticianDTO;
  /** Posição no ranking (empates dividem a posição); null para quem não tem votos. */
  position: number | null;
  total: number;
  byMinistry: { slug: string; name: string; count: number }[];
}

const PAGE = 30;
const votos = (n: number) => `${n.toLocaleString("pt-BR")} ${n === 1 ? "voto" : "votos"}`;

type Filter = "todas" | "com-votos" | "sem-votos";

export function PoliticianRankingList({ rows, teamCount }: { rows: PoliticianRankingRow[]; teamCount: number }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("todas");
  const [limit, setLimit] = useState(PAGE);

  const withVotes = rows.filter((r) => r.total > 0).length;

  const visible = useMemo(() => {
    const q = normalizeName(query.trim());
    return rows.filter((r) => {
      if (filter === "com-votos" && r.total === 0) return false;
      if (filter === "sem-votos" && r.total > 0) return false;
      if (!q) return true;
      const p = r.politician;
      return normalizeName([p.name, p.party, p.uf].filter(Boolean).join(" ")).includes(q);
    });
  }, [rows, query, filter]);

  const filters: { value: Filter; label: string }[] = [
    { value: "todas", label: `Todas (${rows.length})` },
    { value: "com-votos", label: `Com votos (${withVotes})` },
    { value: "sem-votos", label: `Sem votos (${rows.length - withVotes})` },
  ];

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(PAGE);
          }}
          placeholder="Buscar por nome, partido ou UF…"
          aria-label="Buscar figura"
          className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar figuras">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => {
                setFilter(f.value);
                setLimit(PAGE);
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filter === f.value
                  ? "bg-emerald-700 text-white"
                  : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="mt-8 text-center text-sm text-stone-500">Nenhuma figura encontrada.</p>
      ) : (
        <ol className="mt-5 space-y-3">
          {visible.slice(0, limit).map((r) => (
            <RankingItem key={r.politician.id} row={r} teamCount={teamCount} />
          ))}
        </ol>
      )}

      {visible.length > limit && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setLimit((l) => l + PAGE)}
            className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
          >
            Mostrar mais ({visible.length - limit} restantes)
          </button>
        </div>
      )}
    </div>
  );
}

function RankingItem({ row: r, teamCount }: { row: PoliticianRankingRow; teamCount: number }) {
  const [open, setOpen] = useState(false);
  const p = r.politician;
  const top = r.byMinistry[0];
  const others = r.byMinistry.length - 1;
  const podium = r.position !== null && r.position <= 3;
  const teamPct = teamCount > 0 ? Math.round((r.total / teamCount) * 100) : 0;
  const share = (n: number) => (r.total > 0 ? Math.round((n / r.total) * 100) : 0);

  return (
    <li
      className={`rounded-xl border bg-white p-4 ${
        r.position === 1 ? "border-amber-300" : podium ? "border-emerald-200" : "border-stone-200"
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`w-8 shrink-0 text-center tabular-nums ${
            r.position === null
              ? "text-sm text-stone-300"
              : podium
                ? "text-xl font-bold text-emerald-700"
                : "text-sm font-semibold text-stone-400"
          }`}
          aria-label={r.position === null ? "Sem posição" : `${r.position}º lugar`}
        >
          {r.position === null ? "—" : `${r.position}º`}
        </span>
        <PoliticianPhotoButton id={p.id} name={p.name} photoUrl={p.photoUrl} size={podium ? "xl" : "lg"} />
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-1.5">
            <span className={`truncate ${podium ? "text-lg font-bold" : "font-semibold"}`} title={p.name}>
              {p.name}
            </span>
            {p.source === "user" && <CommunityTag />}
          </p>
          <p className="truncate text-xs text-stone-500">
            {[politicianMeta(p), p.office].filter(Boolean).join(" · ") || " "}
          </p>
        </div>
        <div className="shrink-0 text-right">
          {r.total > 0 ? (
            <>
              <p className="font-bold tabular-nums text-stone-900">{votos(r.total)}</p>
              <p className="text-xs tabular-nums text-stone-500">{teamPct}% dos times</p>
            </>
          ) : (
            <p className="text-xs text-stone-400">Sem votos</p>
          )}
        </div>
      </div>

      {top && (
        <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2.5 sm:ml-11">
          <p className="text-[11px] font-medium uppercase tracking-wide text-emerald-700">Mais escalado(a) para</p>
          <div className="mt-0.5 flex items-baseline justify-between gap-3">
            <p className="min-w-0 font-semibold text-emerald-900">{top.name}</p>
            <p className="shrink-0 text-sm tabular-nums text-emerald-800">
              {votos(top.count)}
              {r.byMinistry.length > 1 && <span className="text-emerald-700"> · {share(top.count)}%</span>}
            </p>
          </div>
          {r.byMinistry.length > 1 && (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-emerald-100">
              <div className="h-full rounded-full bg-emerald-600" style={{ width: `${share(top.count)}%` }} />
            </div>
          )}
        </div>
      )}

      {others > 0 && (
        <div className="sm:ml-11">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="mt-2 text-sm font-medium text-emerald-700 hover:underline"
          >
            {open ? "Esconder outros ministérios" : `Ver também em ${others} ${others === 1 ? "outro ministério" : "outros ministérios"}`}
          </button>
          {open && (
            <ul className="mt-2 space-y-2">
              {r.byMinistry.slice(1).map((m) => (
                <li key={m.slug}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0">{m.name}</span>
                    <span className="shrink-0 tabular-nums text-stone-600">
                      {votos(m.count)} · {share(m.count)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100">
                    <div className="h-full rounded-full bg-emerald-300" style={{ width: `${share(m.count)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}
