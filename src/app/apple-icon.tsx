import { logoPng } from "@/lib/og";

// iOS arredonda os cantos sozinho: o ícone ocupa o quadro inteiro.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return logoPng(180, { rounded: false });
}
