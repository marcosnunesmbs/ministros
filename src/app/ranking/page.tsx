import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { MINISTRIES, MINISTRY_AREAS } from "@/data/ministries";
import { getRanking, type MinistryRanking } from "@/repositories/teams";
import { CommunityTag, politicianMeta } from "@/components/PoliticianBadge";
import { PoliticianPhotoButton } from "@/components/PoliticianPhotoButton";
import { CoachDock } from "@/components/lula/CoachDock";
import { MinistryRankingButton } from "@/components/MinistryRankingButton";
import { RankingTabs } from "@/components/RankingTabs";

export const metadata: Metadata = pageMetadata({
  title: "Ranking dos mais escalados",
  description:
    "Veja quais figuras políticas foram mais escolhidas para cada ministério nos times montados pela galera.",
  path: "/ranking",
  ownImage: true,
});
export const dynamic = "force-dynamic";

export default async function RankingPage() {
  const { teamCount, byMinistry } = await getRanking(3);
  const bySlug = new Map<string, MinistryRanking>(byMinistry.map((r) => [r.ministrySlug, r]));

  return (
    <div className="mx-auto flex max-w-[90rem] lg:gap-2 lg:pl-4">
      <CoachDock />
      <div className="min-w-0 flex-1 pb-48 lg:pb-0">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <p className="text-sm font-medium uppercase tracking-widest text-emerald-700">Ranking</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Os mais escalados por ministério</h1>
          <p className="mt-1 text-stone-600">
            Com base em {teamCount} {teamCount === 1 ? "time montado" : "times montados"}.
          </p>
          <RankingTabs active="ministerios" />

          <div className="mt-10 space-y-10">
            {MINISTRY_AREAS.map((area) => (
              <section key={area}>
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-800">{area}</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {MINISTRIES.filter((m) => m.area === area).map((m) => {
                    const r = bySlug.get(m.slug);
                    return (
                      <div key={m.slug} className="rounded-xl border border-stone-200 bg-white p-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{m.name}</p>
                          {r && <p className="shrink-0 text-xs text-stone-400">{r.total} votos</p>}
                        </div>
                        {r && r.top.length > 0 ? (
                          <ol className="mt-3 space-y-2.5">
                            {r.top.map((e, i) => {
                              const pct = Math.round((e.count / r.total) * 100);
                              return (
                                <li key={e.politician._id.toHexString()} className="flex items-center gap-2.5">
                                  <span className="w-3 shrink-0 text-center text-xs text-stone-400 tabular-nums">
                                    {i + 1}
                                  </span>
                                  <PoliticianPhotoButton
                                    id={e.politician._id.toHexString()}
                                    name={e.politician.name}
                                    photoUrl={e.politician.photoUrl}
                                    size={i === 0 ? "xl" : "lg"}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2 text-sm">
                                      <span className="flex min-w-0 items-center gap-1.5">
                                        <span
                                          className={`truncate ${i === 0 ? "font-semibold" : ""}`}
                                          title={e.politician.name}
                                        >
                                          {e.politician.name}
                                        </span>
                                        {e.politician.source === "user" && <CommunityTag />}
                                        <span className="hidden truncate text-xs text-stone-400 sm:inline">
                                          {politicianMeta(e.politician)}
                                        </span>
                                      </span>
                                      <span className="shrink-0 tabular-nums text-stone-600">{pct}%</span>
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
                        ) : (
                          <p className="mt-3 text-sm text-stone-400">Ninguém escalado ainda.</p>
                        )}
                        {r && r.distinct > 3 && (
                          <MinistryRankingButton slug={m.slug} ministryName={m.name} distinct={r.distinct} />
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
