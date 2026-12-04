import { MINISTRIES } from "@/data/ministries";
import { OG_CONTENT_TYPE, OG_SIZE, OgFrame, OgPickList, ogImage } from "@/lib/og";
import { getTeamByShareId, resolvePicks } from "@/repositories/teams";

export const alt = "Um time ministerial montado no Time de Ministros";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

// Ministérios em destaque na imagem; se não estiverem preenchidos, entram os próximos escalados.
const FEATURED = ["fazenda", "casa-civil", "saude", "educacao"];

export default async function Image({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  const team = /^[A-Za-z0-9_-]{6,32}$/.test(shareId) ? await getTeamByShareId(shareId) : null;
  const picks = team ? await resolvePicks(team) : {};
  const filled = MINISTRIES.filter((m) => picks[m.slug]);
  const ordered = [
    ...MINISTRIES.filter((m) => FEATURED.includes(m.slug) && picks[m.slug]),
    ...filled.filter((m) => !FEATURED.includes(m.slug)),
  ].slice(0, 4);

  return ogImage(
    <OgFrame
      eyebrow="Escalação"
      title="Este é o meu time de ministros"
      subtitle={
        filled.length > 0
          ? `${filled.length} de ${MINISTRIES.length} ministérios escalados. E o seu, como seria?`
          : "E o seu, como seria?"
      }
    >
      {ordered.length > 0 && <OgPickList rows={ordered.map((m) => ({ label: m.name, value: picks[m.slug].name }))} />}
    </OgFrame>,
  );
}
