import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { MINISTRIES } from "@/data/ministries";
import { getDashboardStats } from "@/repositories/stats";
import { PoliticianPhotoButton } from "@/components/PoliticianPhotoButton";
import { BarList, ColumnChart, Panel, StatTile, fmt } from "@/components/admin/charts";

export const metadata: Metadata = pageMetadata({
  title: "Admin · Painel",
  description: "Estatísticas do Time de Ministros.",
  path: "/admin",
  noindex: true,
});
export const dynamic = "force-dynamic";

const TZ = "America/Sao_Paulo";
const shortDate = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};
const dateTime = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" }).format(d);
const pct = (part: number, total: number) => (total ? `${fmt((part / total) * 100)}%` : "0%");

const SOURCE_LABEL = { seed: "Catálogo inicial", admin: "Cadastradas pelo admin", user: "Sugeridas por usuários" } as const;

export default async function AdminDashboardPage() {
  const s = await getDashboardStats();
  const full = MINISTRIES.length;
  const signups30 = s.signupsByDay.reduce((a, d) => a + d.count, 0);
  const filled = s.ministryFill.filter((m) => m.count > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Painel</h1>
        <p className="text-xs text-stone-500">Atualizado em {dateTime(new Date())}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Usuários" value={s.users.total} hint={`+${fmt(s.users.new7d)} nos últimos 7 dias`} />
        <StatTile label="Ativos (7 dias)" value={s.users.active7d} hint={`${pct(s.users.active7d, s.users.total)} entraram na semana`} />
        <StatTile label="Times iniciados" value={s.teams.started} hint={`${pct(s.teams.started, s.users.total)} dos usuários`} />
        <StatTile label="Times completos" value={s.teams.complete} hint={`${pct(s.teams.complete, s.teams.started)} dos iniciados`} />
        <StatTile label="Média por time" value={fmt(s.teams.avgPicks, 1)} hint={`de ${full} ministérios`} />
        <StatTile label="Figuras no catálogo" value={s.politicians.total} hint={`+${fmt(s.politicians.suggested30d)} sugeridas em 30 dias`} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Cadastros por dia" subtitle={`Últimos 30 dias · ${fmt(signups30)} no total`} className="lg:col-span-2">
          <ColumnChart
            tableCaption="Cadastros por dia nos últimos 30 dias"
            data={s.signupsByDay.map((d) => ({
              label: shortDate(d.date),
              value: d.count,
              tooltip: `${shortDate(d.date)}: ${fmt(d.count)} ${d.count === 1 ? "cadastro" : "cadastros"}`,
            }))}
          />
        </Panel>

        <Panel title="Progresso dos times" subtitle="Ministérios escalados por time (times iniciados)">
          <BarList
            empty="Nenhum time iniciado ainda."
            rows={
              s.teams.started
                ? s.completion.map((c) => ({
                    key: c.label,
                    label: c.label,
                    value: c.count,
                    valueText: `${fmt(c.count)} · ${pct(c.count, s.teams.started)}`,
                  }))
                : []
            }
          />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Mais escalados" subtitle="Figuras políticas presentes em mais times (qualquer ministério)">
          <BarList
            empty="Ninguém escalado ainda."
            rows={s.topPoliticians.map(({ politician: p, count }) => ({
              key: p._id.toHexString(),
              label: (
                <span className="inline-flex min-w-0 items-center gap-2">
                  <PoliticianPhotoButton id={p._id.toHexString()} name={p.name} photoUrl={p.photoUrl} size="sm" />
                  <span className="truncate">{p.name}</span>
                  <span className="shrink-0 text-xs text-stone-500">{[p.party, p.uf].filter(Boolean).join(" · ")}</span>
                </span>
              ),
              value: count,
              valueText: `${fmt(count)} ${count === 1 ? "time" : "times"}`,
            }))}
          />
        </Panel>

        <Panel title="Ministérios" subtitle={`Times com alguém escalado em cada pasta · ${filled.length} de ${full} com escolhas`}>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">Mais preenchidos</h3>
              <BarList
                max={s.teams.started}
                rows={s.ministryFill.slice(0, 6).map((m) => ({
                  key: m.slug,
                  label: m.name,
                  value: m.count,
                  valueText: pct(m.count, s.teams.started),
                }))}
              />
            </div>
            <div>
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">Menos preenchidos</h3>
              <BarList
                max={s.teams.started}
                rows={s.ministryFill
                  .slice(-6)
                  .reverse()
                  .map((m) => ({ key: m.slug, label: m.name, value: m.count, valueText: pct(m.count, s.teams.started) }))}
              />
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Catálogo por origem" subtitle={`${fmt(s.politicians.total)} figuras políticas`}>
          <BarList
            rows={(["seed", "admin", "user"] as const).map((k) => ({
              key: k,
              label: SOURCE_LABEL[k],
              value: s.politicians.bySource[k],
              valueText: `${fmt(s.politicians.bySource[k])} · ${pct(s.politicians.bySource[k], s.politicians.total)}`,
            }))}
          />
          <p className="mt-4 text-sm">
            <Link href="/admin/figuras?origem=user" className="font-medium text-emerald-700 hover:underline">
              Revisar sugestões de usuários →
            </Link>
          </p>
        </Panel>

        <Panel title="Cadastros recentes" subtitle={`${fmt(s.users.withName)} usuários preencheram o nome · ${fmt(s.users.blocked)} bloqueados`}>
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
    </div>
  );
}
