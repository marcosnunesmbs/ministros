import { MINISTRIES } from "@/data/ministries";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/brand";
import { OG_CONTENT_TYPE, OG_SIZE, OgFrame, ogImage } from "@/lib/og";

export const alt = `${SITE_NAME}: ${SITE_TAGLINE}`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage(
    <OgFrame
      eyebrow="Escalação ministerial"
      title="Se a escolha fosse sua, quem estaria no time do Lula?"
      subtitle={`${MINISTRIES.length} ministérios. Escale uma figura política para cada um, compartilhe o link e veja o ranking.`}
    />,
  );
}
