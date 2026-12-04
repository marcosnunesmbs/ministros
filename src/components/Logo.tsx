import { logoSvg } from "@/lib/brand";

/** Logo vetorial (mesmo desenho dos ícones e das imagens de compartilhamento). */
export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label="Time de Ministros"
      className={className}
      style={{ display: "inline-flex", width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: logoSvg() }}
    />
  );
}
