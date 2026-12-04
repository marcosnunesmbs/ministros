import { logoSvg } from "@/lib/brand";

// Logo vetorial em /logo.svg (README, dados estruturados, uso externo).
export const dynamic = "force-static";

export function GET() {
  return new Response(logoSvg(), {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
  });
}
