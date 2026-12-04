import { logoPng } from "@/lib/og";

// Ícones "maskable" do manifest (Android): monograma reduzido para caber na zona segura.
const ICONS: Record<string, number> = { "maskable-192.png": 192, "maskable-512.png": 512 };

export const dynamic = "force-static";

export function generateStaticParams() {
  return Object.keys(ICONS).map((name) => ({ name }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const size = ICONS[(await params).name];
  if (!size) return new Response("Not found", { status: 404 });
  return logoPng(size, { rounded: false, scale: 0.72 });
}
