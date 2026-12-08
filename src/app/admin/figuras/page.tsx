import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/admin";
import { toPoliticianDTO, type PoliticianSource } from "@/lib/types";
import {
  countMissingFields,
  countUsage,
  listPoliticiansForAdmin,
  topMinistryByPolitician,
  type MissingField,
} from "@/repositories/politicians";
import { MINISTRIES } from "@/data/ministries";
import { CreatePoliticianForm } from "@/components/admin/CreatePoliticianForm";
import { PoliticianRow } from "@/components/admin/PoliticianRow";
import { ParliamentSyncPanel } from "@/components/admin/ParliamentSyncPanel";
import { getParliamentStatus } from "@/lib/parliament";

export const metadata: Metadata = pageMetadata({ title: "Admin · Figuras políticas", description: "Painel de administração do catálogo de figuras políticas.", path: "/admin/figuras", noindex: true });
export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;
const SOURCES: { value: "" | PoliticianSource; label: string }[] = [
  { value: "", label: "Todas as origens" },
  { value: "seed", label: "Catálogo inicial" },
  { value: "admin", label: "Cadastradas pelo admin" },
  { value: "user", label: "Sugeridas por usuários" },
];

const MISSING: { value: MissingField; param: string; label: string }[] = [
  { value: "photoUrl", param: "sem-foto", label: "Sem foto" },
  { value: "party", param: "sem-partido", label: "Sem partido" },
  { value: "uf", param: "sem-estado", label: "Sem estado (UF)" },
];

type SearchParams = Promise<{ q?: string; origem?: string; falta?: string; pagina?: string }>;

export default async function AdminPoliticiansPage({ searchParams }: { searchParams: SearchParams }) {
  // Para quem não é admin, a página simplesmente não existe.
  if (!(await getAdminSession())) notFound();

  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 80);
  const source = SOURCES.find((s) => s.value && s.value === sp.origem)?.value || undefined;
  const missing = MISSING.find((m) => m.param === sp.falta);
  const page = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);

  const { items, total } = await listPoliticiansForAdmin({ query: q, source, missing: missing?.value, page, pageSize: PAGE_SIZE });
  const ids = items.map((p) => p._id);
  const [usage, topMinistry, parliamentStatus, missingCounts] = await Promise.all([
    countUsage(ids),
    topMinistryByPolitician(ids),
    getParliamentStatus(),
    countMissingFields(),
  ]);
  const ministryName = new Map(MINISTRIES.map((m) => [m.slug, m.name]));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (n: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (source) params.set("origem", source);
    if (missing) params.set("falta", missing.param);
    if (n > 1) params.set("pagina", String(n));
    const s = params.toString();
    return `/admin/figuras${s ? `?${s}` : ""}`;
  };

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold tracking-tight">Figuras políticas</h1>
      <p className="mt-1 text-stone-600">
        Os nomes cadastrados aqui aparecem como opção para todos os usuários. Quem não encontrar um nome pode
        sugerir um novo, que aparece abaixo com a marca “sugerido”.
      </p>

      <div className="mt-8">
        <CreatePoliticianForm />
      </div>

      <div className="mt-6">
        <ParliamentSyncPanel
          status={parliamentStatus.map((st) => ({ ...st, fetchedAt: st.fetchedAt?.toISOString() ?? null }))}
        />
      </div>

      <form className="mt-8 flex flex-wrap gap-2" action="/admin/figuras">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por nome…"
          className="min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm"
        />
        <select
          name="origem"
          defaultValue={source ?? ""}
          className="rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm"
        >
          {SOURCES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          name="falta"
          defaultValue={missing?.param ?? ""}
          aria-label="Dados faltando"
          className="rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm"
        >
          <option value="">Com ou sem dados faltando</option>
          {MISSING.map((m) => (
            <option key={m.param} value={m.param}>
              {m.label} ({missingCounts[m.value]})
            </option>
          ))}
        </select>
        <button className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-stone-50">
          Filtrar
        </button>
      </form>

      <p className="mt-4 text-sm text-stone-500">
        {total} {total === 1 ? "resultado" : "resultados"}
      </p>

      <ul className="mt-2 divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white">
        {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-stone-500">Nada encontrado.</li>}
        {items.map((p) => (
          <PoliticianRow key={p._id.toHexString()} politician={toPoliticianDTO(p)} usage={usage.get(p._id.toHexString()) ?? 0}
            topMinistry={(() => {
              const t = topMinistry.get(p._id.toHexString());
              return t ? { name: ministryName.get(t.slug) ?? t.slug, count: t.count } : undefined;
            })()}
          />
        ))}
      </ul>

      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="text-emerald-700 hover:underline">
              ← Anterior
            </Link>
          ) : (
            <span />
          )}
          <span className="text-stone-500">
            Página {page} de {pages}
          </span>
          {page < pages ? (
            <Link href={pageHref(page + 1)} className="text-emerald-700 hover:underline">
              Próxima →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
