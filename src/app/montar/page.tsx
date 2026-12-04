import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/currentUser";
import { toPoliticianDTO, type PoliticianDTO } from "@/lib/types";
import { getOrCreateTeam, resolvePicks } from "@/repositories/teams";
import { TeamBuilder } from "@/components/TeamBuilder";
import { CoachDock } from "@/components/lula/CoachDock";

export const metadata: Metadata = pageMetadata({ title: "Meu time", description: "Monte o seu time ministerial.", path: "/montar", noindex: true });
export const dynamic = "force-dynamic";

export default async function MontarPage() {
  const { user, stale } = await getCurrentUser();
  if (stale) redirect("/sair");
  if (!user) redirect("/login?next=/montar");

  const team = await getOrCreateTeam(user.id);
  const resolved = await resolvePicks(team);
  const initialPicks: Record<string, PoliticianDTO> = Object.fromEntries(
    Object.entries(resolved).map(([slug, p]) => [slug, toPoliticianDTO(p)]),
  );

  return (
    <div className="mx-auto flex max-w-[90rem] lg:gap-2 lg:pl-4">
      <CoachDock />
      <div className="min-w-0 flex-1 pb-48 lg:pb-0">
        <TeamBuilder initialPicks={initialPicks} sharePath={`/time/${team.shareId}`} />
      </div>
    </div>
  );
}
