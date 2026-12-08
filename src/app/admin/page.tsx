import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { MINISTRIES } from "@/data/ministries";
import { getDashboardStats } from "@/repositories/stats";
import { PoliticianPhotoButton } from "@/components/PoliticianPhotoButton";
import { BarList, Chapter, ColumnChart, Em, Funnel, Panel, StatTile, fmt, type Delta } from "@/components/admin/charts";

export const metadata: Metadata = pageMetadata({
  title: "Admin · Painel",
  description: "Estatísticas do Time de Ministros.",
  path: "/admin",
  noindex: true,
});
export const dynamic = "force-dynamic";

// O painel segue "Storytelling com Dados" (Cole Nussbaumer Knaflic):
// 1. resumo no topo com a ideia principal em frases; 2. capítulos em ordem de história
// (chegada → engajamento → preferências → operação); 3. títulos que dizem a conclusão;
// 4. cinza por padrão e cor só no dado que importa; 5. sem grades/bordas desnecessárias.

const TZ = "America/Sao_Paulo";
const shortDate = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};
const dateTime = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" }).format(d);
const share = (part: number, total: number) => (total ? (part / total) * 100 : 0);
const pct = (part: number, total: number) => `${fmt(share(part, total))}%`;
const plural = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`;

/** Variação contra o período anterior, em texto e tom. */
function delta(current: number, previous: number, period: string): Delta {
  if (previous === 0 && current === 0) return { text: `igual ${period}`, tone: "flat" };
  if (previous === 0) return { text: `+${fmt(current)} ${period} (antes: 0)`, tone: "good" };
  const change = ((current - previous) / previous) * 100;
  if (Math.abs(change) < 1) return { text: `estável ${period}`, tone: "flat" };
  return { text: `${change > 0 ? "▲" : "▼"} ${fmt(Math.abs(change))}% ${period}`, tone: change > 0 ? "good" : "bad" };
}

const SOURCE_LABEL = { seed: "Catálogo inicial", admin: "Cadastradas pelo admin", user: "Sugeridas por usuários" } as const;

export default async function AdminDashboardPage() {
  const s = await getDashboardStats();
  const full = MINISTRIES.length;
  const half = Math.ceil(full / 2);

  // --- Chegada -------------------------------------------------------------------------
  const days = s.signupsByDay;
  const last7 = days.slice(-7).reduce((a, d) => a + d.count, 0);
  const prev7 = days.slice(-14, -7).reduce((a, d) => a + d.count, 0);
  const signups30 = days.reduce((a, d) => a + d.count, 0);
  const peak = days.reduce((p, d) => (d.count > p.count ? d : p), days[0]);
  const signupDelta = delta(last7, prev7, "vs. 7 dias anteriores");

  // --- Engajamento ---------------------------------------------------------------------
  const funnel = [
    { label: "Criaram conta", value: s.users.total },
    { label: "Começaram um time", value: s.teams.started },
    { label: `Escalaram metade ou mais (${half}+)`, value: s.teams.halfway },
    { label: `Completaram os ${full} ministérios`, value: s.teams.complete },
  ];
  const drops = funnel.slice(1).map((f, i) => ({ from: funnel[i].label, to: f.label, lost: funnel[i].value - f.value }));
  const worstDrop = drops.reduce((w, d) => (d.lost > w.lost ? d : w), drops[0]);
  const topBucket = s.completion.reduce((b, c) => (c.count > b.count ? c : b), s.completion[0]);

  // --- Preferências --------------------------------------------------------------------
  const filled = s.ministryFill.filter((m) => m.count > 0);
  const empty = s.ministryFill.filter((m) => m.count === 0);
  const topMinistry = s.ministryFill[0];
  const leastMinistry = filled[filled.length - 1];
  const topPol = s.topPoliticians[0];
  const lowShare = (count: number) => s.teams.started > 0 && share(count, s.teams.started) < 25;

  // --- Resumo (a "grande ideia" em até 3 frases) ------------------------------------------
  const story: React.ReactNode[] = [];
  story.push(
    <>
      Nos últimos 7 dias chegaram <Em>{plural(last7, "novo usuário", "novos usuários")}</Em>
      {prev7 || last7 ? (
        <>
          {" "}
          (<Em tone={signupDelta.tone === "bad" ? "warn" : signupDelta.tone === "good" ? "focus" : "base"}>{signupDelta.text}</Em>)
        </>
      ) : null}
      , e <Em>{pct(s.users.active7d, s.users.total)}</Em> da base entrou no site na semana.
    </>,
  );
  if (s.users.total > 0 && worstDrop && worstDrop.lost > 0) {
    story.push(
      <>
        <Em>{pct(s.teams.started, s.users.total)}</Em> dos usuários começaram um time e <Em>{pct(s.teams.complete, s.users.total)}</Em>{" "}
        completaram. A maior perda é entre “{worstDrop.from.toLowerCase()}” e “{worstDrop.to.toLowerCase()}”:{" "}
        <Em tone="warn">{plural(worstDrop.lost, "pessoa ficou", "pessoas ficaram")}</Em> pelo caminho.
      </>,
    );
  }
  if (topMinistry && topMinistry.count > 0) {
    story.push(
      <>
        <Em>{topMinistry.name}</Em> é a pasta mais disputada ({pct(topMinistry.count, s.teams.started)} dos times)
        {topPol && (
          <>
            {" "}
            e <Em>{topPol.politician.name}</Em> é a figura mais escalada ({plural(topPol.count, "time", "times")})
          </>
        )}
        {empty.length > 0 ? (
          <>
            ; <Em tone="warn">{plural(empty.length, "ministério segue", "ministérios seguem")} sem nenhuma escolha</Em>.
          </>
        ) : (
          "."
        )}
      </>,
    );
  }

  return (
    <div className="space-y-10">
      {/* Resumo: o que o admin precisa saber em 10 segundos */}
      <section aria-labelledby="resumo" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h1 id="resumo" className="text-2xl font-bold tracking-tight">
            Painel
          </h1>
          <p className="text-xs text-stone-500">Atualizado em {dateTime(new Date())}</p>
        </div>
        <div className="rounded-xl border-l-4 border-emerald-600 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Em resumo</p>
          {s.users.total === 0 ? (
            <p className="mt-2 text-stone-700">Ainda não há usuários: a história começa no primeiro cadastro.</p>
          ) : (
            <ul className="mt-2 space-y-2 text-[15px] leading-relaxed text-stone-700">
              {story.map((line, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-stone-400" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 1. Chegada */}
      <Chapter n={1} title="Chegada" question="Quantas pessoas estão chegando, e em que ritmo?">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Usuários" value={s.users.total} hint={`${fmt(s.users.new30d)} nos últimos 30 dias`} />
          <StatTile label="Novos em 7 dias" value={last7} delta={signupDelta} />
          <StatTile label="Ativos em 7 dias" value={s.users.active7d} hint={`${pct(s.users.active7d, s.users.total)} da base`} />
          <StatTile label="Bloqueados" value={s.users.blocked} hint={`${fmt(s.users.withName)} preencheram o nome`} />
        </div>
        <Panel
          title={
            signups30 === 0 ? (
              "Nenhum cadastro nos últimos 30 dias"
            ) : (
              <>
                {plural(signups30, "cadastro", "cadastros")} em 30 dias; o pico foi em <Em>{shortDate(peak.date)}</Em>, com{" "}
                {plural(peak.count, "cadastro", "cadastros")}
              </>
            )
          }
          subtitle="Cadastros por dia · últimos 7 dias em destaque"
        >
          <ColumnChart
            tableCaption="Cadastros por dia nos últimos 30 dias"
            legend={
              <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> últimos 7 dias ({fmt(last7)})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-stone-300" /> dias anteriores
                </span>
              </span>
            }
            data={days.map((d, i) => ({
              label: shortDate(d.date),
              value: d.count,
              tone: i >= days.length - 7 ? "focus" : "base",
              note: d === peak && d.count > 0 ? fmt(d.count) : undefined,
              tooltip: `${shortDate(d.date)}: ${plural(d.count, "cadastro", "cadastros")}`,
            }))}
          />
        </Panel>
      </Chapter>

      {/* 2. Engajamento */}
      <Chapter n={2} title="Engajamento" question="Quem chega monta o time até o fim?">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <Panel
            className="lg:col-span-3"
            title={
              s.users.total === 0 ? (
                "Sem usuários ainda"
              ) : (
                <>
                  De cada 100 pessoas que criam conta, <Em>{fmt(share(s.teams.complete, s.users.total))}</Em> completam o time
                </>
              )
            }
            subtitle="Funil do cadastro ao time completo · a maior perda em âmbar"
          >
            <Funnel steps={funnel} />
          </Panel>
          <Panel
            className="lg:col-span-2"
            title={
              s.teams.started === 0 || !topBucket ? (
                "Nenhum time iniciado ainda"
              ) : (
                <>
                  A maioria dos times para em <Em>{topBucket.label}</Em> ministérios
                </>
              )
            }
            subtitle={`Times iniciados por faixa de ministérios escalados · média de ${fmt(s.teams.avgPicks, 1)} de ${full}`}
          >
            <BarList
              empty="Nenhum time iniciado ainda."
              rows={
                s.teams.started
                  ? s.completion.map((c) => ({
                      key: c.label,
                      label: c.label,
                      value: c.count,
                      tone: c === topBucket ? "focus" : "base",
                      valueText: `${fmt(c.count)} · ${pct(c.count, s.teams.started)}`,
                    }))
                  : []
              }
            />
          </Panel>
        </div>
      </Chapter>

      {/* 3. Preferências */}
      <Chapter n={3} title="Preferências" question="Quem e quais pastas estão sendo escolhidos?">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel
            title={
              topPol ? (
                <>
                  <Em>{topPol.politician.name}</Em> lidera, presente em {pct(topPol.count, s.teams.started)} dos times
                </>
              ) : (
                "Ninguém escalado ainda"
              )
            }
            subtitle="Figuras políticas em mais times (qualquer ministério) · top 10"
          >
            <BarList
              empty="Ninguém escalado ainda."
              rows={s.topPoliticians.map(({ politician: p, count }, i) => ({
                key: p._id.toHexString(),
                tone: i === 0 ? "focus" : "base",
                label: (
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <PoliticianPhotoButton id={p._id.toHexString()} name={p.name} photoUrl={p.photoUrl} size="sm" />
                    <span className="truncate">{p.name}</span>
                    <span className="shrink-0 text-xs font-normal text-stone-500">{[p.party, p.uf].filter(Boolean).join(" · ")}</span>
                  </span>
                ),
                value: count,
                valueText: plural(count, "time", "times"),
              }))}
            />
            <p className="mt-4 text-sm">
              <Link href="/ranking" className="font-medium text-emerald-700 hover:underline">
                Ver ranking completo →
              </Link>
            </p>
          </Panel>

          <Panel
            title={
              !topMinistry || topMinistry.count === 0 ? (
                "Nenhum ministério preenchido ainda"
              ) : empty.length > 0 ? (
                <>
                  {topMinistry.name} é a mais disputada; <Em tone="warn">{plural(empty.length, "pasta vazia", "pastas vazias")}</Em>
                </>
              ) : (
                <>
                  {topMinistry.name} é a mais disputada; <Em tone="warn">{leastMinistry?.name}</Em> a mais esquecida
                </>
              )
            }
            subtitle={`% dos times iniciados com alguém em cada pasta · ${filled.length} de ${full} com escolhas · abaixo de 25% em âmbar`}
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <h4 className="mb-2 text-xs font-medium text-stone-500">Mais preenchidos</h4>
                <BarList
                  max={s.teams.started}
                  rows={s.ministryFill.slice(0, 6).map((m, i) => ({
                    key: m.slug,
                    label: m.name,
                    value: m.count,
                    tone: i === 0 && m.count > 0 ? "focus" : "base",
                    valueText: pct(m.count, s.teams.started),
                  }))}
                />
              </div>
              <div>
                <h4 className="mb-2 text-xs font-medium text-stone-500">Menos preenchidos</h4>
                <BarList
                  max={s.teams.started}
                  rows={s.ministryFill
                    .slice(-6)
                    .reverse()
                    .map((m) => ({
                      key: m.slug,
                      label: m.name,
                      value: m.count,
                      tone: lowShare(m.count) || m.count === 0 ? "warn" : "base",
                      valueText: m.count === 0 ? "nenhum" : pct(m.count, s.teams.started),
                    }))}
                />
              </div>
            </div>
          </Panel>
        </div>
      </Chapter>

      {/* 4. Operação */}
      <Chapter n={4} title="Operação" question="O que precisa da atenção do admin?">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel
            title={
              s.politicians.suggested30d > 0 ? (
                <>
                  <Em tone="warn">{plural(s.politicians.suggested30d, "sugestão", "sugestões")}</Em> de usuários em 30 dias para revisar
                </>
              ) : (
                "Nenhuma sugestão nova de usuários em 30 dias"
              )
            }
            subtitle={`Catálogo por origem · ${fmt(s.politicians.total)} figuras políticas`}
          >
            <BarList
              rows={(["seed", "admin", "user"] as const).map((k) => ({
                key: k,
                label: SOURCE_LABEL[k],
                value: s.politicians.bySource[k],
                tone: k === "user" && s.politicians.suggested30d > 0 ? "warn" : "base",
                valueText: `${fmt(s.politicians.bySource[k])} · ${pct(s.politicians.bySource[k], s.politicians.total)}`,
              }))}
            />
            <p className="mt-4 text-sm">
              <Link href="/admin/figuras?origem=user" className="font-medium text-emerald-700 hover:underline">
                Revisar sugestões de usuários →
              </Link>
            </p>
          </Panel>

          <Panel title="Cadastros recentes" subtitle="Os 6 últimos usuários">
            {s.recentUsers.length === 0 ? (
              <p className="text-sm text-stone-500">Nenhum usuário ainda.</p>
            ) : (
              <ul className="divide-y divide-stone-100 text-sm">
                {s.recentUsers.map((u) => (
                  <li key={u._id.toHexString()} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/admin/usuarios?q=${encodeURIComponent(u.email)}`} className="min-w-0 truncate hover:underline">
                      {u.name ? <span className="font-medium">{u.name} </span> : null}
                      <span className="text-stone-500">{u.email}</span>
                    </Link>
                    <span className="shrink-0 text-xs text-stone-500">{dateTime(u.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-sm">
              <Link href="/admin/usuarios" className="font-medium text-emerald-700 hover:underline">
                Gerenciar usuários →
              </Link>
            </p>
          </Panel>
        </div>
      </Chapter>
    </div>
  );
}
