import type { PoliticianDTO } from "@/lib/types";

export { Avatar } from "./Avatar";

export function politicianMeta(p: Pick<PoliticianDTO, "party" | "uf">): string {
  return [p.party, p.uf].filter(Boolean).join(" · ");
}

export function CommunityTag() {
  return (
    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-800">
      sugerido
    </span>
  );
}
