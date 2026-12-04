import { logoPng } from "@/lib/og";

// Favicon e ícones PNG (Next gera /icon/32, /icon/192 e /icon/512 e as tags <link rel="icon">).
export function generateImageMetadata() {
  return [32, 192, 512].map((s) => ({ id: String(s), size: { width: s, height: s }, contentType: "image/png" }));
}

export default async function Icon({ id }: { id: Promise<string> | string }) {
  const size = Number(await id);
  return logoPng(size, { rounded: true });
}
