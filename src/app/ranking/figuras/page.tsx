import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { MINISTRY_BY_SLUG } from "@/data/ministries";
import { toPoliticianDTO } from "@/lib/types";
import { getPoliticianRanking } from "@/repositories/politicians";
import { CoachDock } from "@/components/lula/CoachDock";
import { RankingTabs } from "@/components/RankingTabs";
import { PoliticianRankingList, type PoliticianRankingRow } from "@/components/PoliticianRankingList";

export const metadata: Metadata = pageMetadata({
  title: "Ranking das figuras mais escaladas",
  description:
    "Veja quais figuras políticas foram mais escaladas nos times da galera e para quais ministérios cada uma é mais escolhida.",
  path: "/ranking/figuras",
});
export const dynamic = "force-dynamic";

export default async function PoliticianRankingPage() {
  const { teamCount, entries } = await getPoliticianRanking();

  // Posição com empate dividido (1º, 2º, 2º, 4º…); quem não tem votos fica sem posição.
  let position = 0;
  const rows: PoliticianRankingRow[] = entries.map((e, i) => {
    if (e.total > 0 && (i === 0 || entries[i - 1].total !== e.total)) position = i + 1;
    return {
      politician: toPoliticianDTO(e.politician),
      position: e.total > 0 ? position : null,
      total: e.total,
      byMinistry: e.byMinistry
        .filter((m) => MINISTRY_BY_SLUG[m.slug])
        .map((m) => ({ slug: m.slug, name: MINISTRY_BY_SLUG[m.slug].name, count: m.count })),
    };
  });

  return (
    <div className="mx-auto flex max-w-[90rem] lg:gap-2 lg:pl-4">
      <CoachDock />
      <div className="min-w-0 flex-1 pb-48 lg:pb-0">
        <div className="mx-auto max-w-4xl px-4 py-10">
          <p className="text-sm font-medium uppercase tracking-widest text-emerald-700">Ranking</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">As figuras mais escaladas</h1>
          <p className="mt-1 text-stone-600">
            Todas as figuras do catálogo, pelo total de times que as escalaram ({teamCount}{" "}
            {teamCount === 1 ? "time montado" : "times montados"}), com o ministério em que cada uma é mais escolhida.
          </p>
          <RankingTabs active="figuras" />

          <div className="mt-8">
            <PoliticianRankingList rows={rows} teamCount={teamCount} />
          </div>
        </div>
      </div>
    </div>
  );
}
