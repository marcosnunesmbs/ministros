import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { MINISTRIES, MINISTRY_AREAS } from "@/data/ministries";
import { getTeamByShareId, resolvePicks } from "@/repositories/teams";
import { Avatar, CommunityTag, politicianMeta } from "@/components/PoliticianBadge";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ shareId: string }> };

async function load(shareId: string) {
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(shareId)) return null;
  const team = await getTeamByShareId(shareId);
  if (!team) return null;
  return { team, picks: await resolvePicks(team) };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { shareId } = await params;
  const data = await load(shareId);
  if (!data) return { title: "Time não encontrado", robots: { index: false, follow: false } };
  const filled = Object.keys(data.picks).length;
  const highlight = ["fazenda", "casa-civil", "saude", "educacao"]
    .map((s) => data.picks[s]?.name)
    .filter(Boolean)
    .join(", ");
  return {
    ...pageMetadata({
      title: "Meu time de ministros",
      description: `${filled} de ${MINISTRIES.length} ministérios escalados${highlight ? `, com ${highlight}` : ""}. Monte o seu também!`,
      path: `/time/${shareId}`,
      ownImage: true,
    }),
    // Times são pessoais: compartilháveis, mas fora dos buscadores.
    robots: { index: false, follow: true },
  };
}

export default async function PublicTeamPage({ params }: Params) {
  const data = await load((await params).shareId);
  if (!data) notFound();
  const { picks } = data;
  const filled = MINISTRIES.filter((m) => picks[m.slug]).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-widest text-emerald-700">Escalação</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Um time ministerial para o governo Lula</h1>
          <p className="mt-1 text-stone-600">
            {filled} de {MINISTRIES.length} ministérios escalados
          </p>
        </div>
        <Link
          href="/cadastro"
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
        >
          Monte o seu
        </Link>
      </div>

      <div className="mt-10 space-y-10">
        {MINISTRY_AREAS.map((area) => (
          <section key={area}>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-800">{area}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {MINISTRIES.filter((m) => m.area === area).map((m) => {
                const p = picks[m.slug];
                return (
                  <div
                    key={m.slug}
                    className={`rounded-xl border bg-white p-4 ${p ? "border-emerald-200" : "border-dashed border-stone-300"}`}
                  >
                    <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{m.name}</p>
                    {p ? (
                      <div className="mt-3 flex items-center gap-3">
                        <Avatar name={p.name} photoUrl={p.photoUrl} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 font-semibold">
                            <span className="truncate">{p.name}</span>
                            {p.source === "user" && <CommunityTag />}
                          </p>
                          <p className="truncate text-xs text-stone-500">{politicianMeta(p) || " "}</p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-3 py-2 text-sm text-stone-400">Vaga em aberto</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
