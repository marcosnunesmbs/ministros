import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/currentUser";
import { toPoliticianDTO, type PoliticianDTO } from "@/lib/types";
import { getOrCreateTeam, resolvePicks } from "@/repositories/teams";
import { TeamBuilder } from "@/components/TeamBuilder";

export const metadata: Metadata = { title: "Meu time" };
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

  return <TeamBuilder initialPicks={initialPicks} sharePath={`/time/${team.shareId}`} />;
}
