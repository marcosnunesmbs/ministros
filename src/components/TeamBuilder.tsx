"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MINISTRIES, MINISTRY_AREAS, MINISTRY_BY_SLUG } from "@/data/ministries";
import type { PoliticianDTO } from "@/lib/types";
import { FigureSearch } from "./FigureSearch";
import { MinistryCard } from "./MinistryCard";
import { ShareButton } from "./ShareButton";
import { lulaReact, reactions } from "./lula/events";

interface Props {
  initialPicks: Record<string, PoliticianDTO>;
  sharePath: string;
}

export function TeamBuilder({ initialPicks, sharePath }: Props) {
  const [picks, setPicks] = useState(initialPicks);

  const filled = MINISTRIES.filter((m) => picks[m.slug]).length;
  const pct = Math.round((filled / MINISTRIES.length) * 100);

  // Comemora quando o time fica completo (não ao abrir a página já completo).
  const prevFilled = useRef(filled);
  useEffect(() => {
    if (filled === MINISTRIES.length && prevFilled.current < filled) {
      const t = setTimeout(() => lulaReact(reactions.complete()), 400);
      prevFilled.current = filled;
      return () => clearTimeout(t);
    }
    prevFilled.current = filled;
  }, [filled]);

  // politicianId -> slug do ministério onde está escalado
  const usedBy = useMemo(() => {
    const out: Record<string, string> = {};
    for (const [slug, p] of Object.entries(picks)) out[p.id] = slug;
    return out;
  }, [picks]);

  function usedElsewhereFor(slug: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [polId, s] of Object.entries(usedBy)) {
      if (s !== slug) out[polId] = MINISTRY_BY_SLUG[s]?.name ?? s;
    }
    return out;
  }

  function handleChange(slug: string, p: PoliticianDTO | null) {
    setPicks((prev) => {
      const next = { ...prev };
      if (p) next[slug] = p;
      else delete next[slug];
      return next;
    });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="sticky top-14 z-20 -mx-4 mb-8 border-b border-stone-200 bg-(--app-bg)/95 px-4 py-4 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Meu time</h1>
            <p className="text-sm text-stone-600">
              {filled} de {MINISTRIES.length} ministérios escalados · salvo automaticamente
            </p>
          </div>
          <ShareButton path={sharePath} />
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <FigureSearch picks={picks} usedBy={usedBy} onPicked={(slug, p) => handleChange(slug, p)} />

      <div className="space-y-10">
        {MINISTRY_AREAS.map((area) => (
          <section key={area}>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-800">{area}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {MINISTRIES.filter((m) => m.area === area).map((m) => (
                <MinistryCard
                  key={m.slug}
                  ministry={m}
                  pick={picks[m.slug]}
                  usedElsewhere={usedElsewhereFor(m.slug)}
                  onChange={handleChange}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
