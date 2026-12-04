import { ImageResponse } from "next/og";
import { BRAND, SITE_NAME, logoDataUri } from "./brand";

// Base visual das imagens de compartilhamento (Open Graph / Twitter / WhatsApp).
// Satori: todo elemento com mais de um filho precisa de display: flex.

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

interface FrameProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}

export function OgFrame({ eyebrow, title, subtitle, children }: FrameProps) {
  // Com lista (time/ranking), o bloco de título fica mais compacto para caber tudo.
  const compact = !!children;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: "56px 64px",
        color: BRAND.white,
        background: `linear-gradient(135deg, ${BRAND.greenDeep} 0%, ${BRAND.greenDark} 45%, ${BRAND.green} 100%)`,
        position: "relative",
      }}
    >
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 14, background: BRAND.gold, display: "flex" }} />
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoDataUri()} width={72} height={72} alt="" />
        <div style={{ display: "flex", fontSize: 34, letterSpacing: -0.5 }}>{SITE_NAME}</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", marginTop: compact ? 28 : 44, flex: 1 }}>
        {eyebrow && (
          <div style={{ display: "flex", fontSize: 24, color: BRAND.gold, textTransform: "uppercase", letterSpacing: 4 }}>
            {eyebrow}
          </div>
        )}
        <div style={{ display: "flex", fontSize: compact ? 54 : title.length > 40 ? 58 : 70, lineHeight: 1.08, marginTop: compact ? 6 : 12, letterSpacing: -1.5 }}>
          {title}
        </div>
        {subtitle && (
          <div style={{ display: "flex", fontSize: compact ? 26 : 30, marginTop: compact ? 10 : 20, color: "rgba(255,255,255,0.82)", lineHeight: 1.3 }}>
            {subtitle}
          </div>
        )}
        {children}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22, color: "rgba(255,255,255,0.7)" }}>
        <div style={{ display: "flex" }}>Monte o seu time ministerial</div>
        <div style={{ display: "flex", color: BRAND.gold }}>Projeto lúdico e não oficial</div>
      </div>
    </div>
  );
}

export function ogImage(node: React.ReactElement): ImageResponse {
  return new ImageResponse(node, OG_SIZE);
}

/** Lista "Ministério → Nome" usada nas imagens do time e do ranking. */
export function OgPickList({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", marginTop: 22, gap: 12 }}>
      {rows.map((r) => (
        <div
          key={r.label}
          style={{
            display: "flex",
            flexDirection: "column",
            width: 520,
            padding: "10px 18px",
            borderRadius: 14,
            background: "rgba(255,255,255,0.1)",
            borderLeft: `4px solid ${BRAND.gold}`,
          }}
        >
          <div style={{ display: "flex", fontSize: 18, color: BRAND.gold, textTransform: "uppercase", letterSpacing: 2 }}>
            {r.label}
          </div>
          <div style={{ display: "flex", fontSize: 26, marginTop: 2 }}>{r.value}</div>
        </div>
      ))}
    </div>
  );
}

/** Ícone quadrado em PNG a partir do logo. */
export function logoPng(size: number, opts?: { rounded?: boolean; scale?: number }): ImageResponse {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "transparent" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoDataUri(opts)} width={size} height={size} alt="" />
      </div>
    ),
    { width: size, height: size },
  );
}
