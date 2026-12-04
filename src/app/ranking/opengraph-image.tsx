import { MINISTRY_BY_SLUG } from "@/data/ministries";
import { OG_CONTENT_TYPE, OG_SIZE, OgFrame, OgPickList, ogImage } from "@/lib/og";
import { getRanking } from "@/repositories/teams";

export const alt = "Ranking: as figuras políticas mais escaladas por ministério";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
// Gerada na hora (não no build): o ranking muda e o build não deve depender do banco.
export const dynamic = "force-dynamic";

const FEATURED = ["fazenda", "casa-civil", "saude", "educacao", "justica", "relacoes-exteriores"];

export default async function Image() {
  const { teamCount, byMinistry } = await getRanking(1);
  const leaders = new Map(byMinistry.map((r) => [r.ministrySlug, r.top[0]]));
  const rows = FEATURED.filter((s) => leaders.get(s))
    .slice(0, 4)
    .map((s) => ({ label: MINISTRY_BY_SLUG[s].name, value: leaders.get(s)!.politician.name }));

  return ogImage(
    <OgFrame
      eyebrow="Ranking"
      title="Os mais escalados por ministério"
      subtitle={
        teamCount > 0
          ? `Com base em ${teamCount} ${teamCount === 1 ? "time montado" : "times montados"}.`
          : "Monte o seu time e entre na disputa."
      }
    >
      {rows.length > 0 && <OgPickList rows={rows} />}
    </OgFrame>,
  );
}
