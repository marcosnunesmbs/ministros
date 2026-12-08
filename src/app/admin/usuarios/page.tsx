import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { getAdminSession, isAdminEmail } from "@/lib/admin";
import { MINISTRIES } from "@/data/ministries";
import { getTermsStatus, listUsersForAdmin, type UserFilter } from "@/repositories/users";
import { UserRow } from "@/components/admin/UserRow";
import { TermsNoticePanel } from "@/components/admin/TermsNoticePanel";
import { CURRENT_TERMS, TERMS_HISTORY, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = pageMetadata({
  title: "Admin · Usuários",
  description: "Gerenciamento de usuários.",
  path: "/admin/usuarios",
  noindex: true,
});
export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;
const FILTERS: { value: UserFilter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "ativos", label: "Ativos nos últimos 7 dias" },
  { value: "sem-time", label: "Sem time" },
  { value: "bloqueados", label: "Bloqueados" },
  { value: "sem-boas-vindas", label: "Sem e-mail de boas-vindas" },
  { value: "termos-desatualizados", label: "Termos desatualizados" },
];

const fmtDate = (d?: Date) =>
  d
    ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(d)
    : undefined;

type SearchParams = Promise<{ q?: string; filtro?: string; pagina?: string }>;

export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await getAdminSession();
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 120);
  const filter = FILTERS.find((f) => f.value === sp.filtro)?.value ?? "todos";
  const page = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);

  const [{ items, total }, termsStatus] = await Promise.all([
    listUsersForAdmin({ query: q, filter, page, pageSize: PAGE_SIZE }),
    getTermsStatus(),
  ]);
  const versionLabel = new Map(TERMS_HISTORY.map((v) => [v.version, v.label]));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (n: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (filter !== "todos") params.set("filtro", filter);
    if (n > 1) params.set("pagina", String(n));
    const s = params.toString();
    return `/admin/usuarios${s ? `?${s}` : ""}`;
  };

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold tracking-tight">Usuários</h1>
      <p className="mt-1 text-stone-600">
        Bloquear derruba as sessões e impede novos logins. Excluir apaga a conta e o time; nomes que a pessoa sugeriu
        continuam no catálogo.
      </p>

      <TermsNoticePanel versionLabel={CURRENT_TERMS.label} {...termsStatus} />

      <form className="mt-6 flex flex-wrap gap-2" action="/admin/usuarios">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por e-mail ou nome…"
          className="min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm"
        />
        <select name="filtro" defaultValue={filter} className="rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm">
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <button className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-stone-50">
          Filtrar
        </button>
      </form>

      <p className="mt-4 text-sm text-stone-500">
        {total} {total === 1 ? "usuário" : "usuários"}
      </p>

      <ul className="mt-2 divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white">
        {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-stone-500">Ninguém encontrado.</li>}
        {items.map((u) => (
          <UserRow
            key={u._id.toHexString()}
            totalMinistries={MINISTRIES.length}
            user={{
              id: u._id.toHexString(),
              email: u.email,
              name: u.name,
              createdAt: fmtDate(u.createdAt)!,
              lastLoginAt: fmtDate(u.lastLoginAt),
              blocked: !!u.blockedAt,
              welcomeSent: !!u.welcomeEmailSentAt,
              terms:
                u.termsVersion === TERMS_VERSION
                  ? { status: "ok" }
                  : {
                      status: "outdated",
                      accepted: u.termsVersion ? (versionLabel.get(u.termsVersion) ?? u.termsVersion) : undefined,
                      notifiedAt: u.termsNotice?.version === TERMS_VERSION ? fmtDate(u.termsNotice.sentAt) : undefined,
                      openedAt: u.termsNotice?.version === TERMS_VERSION ? fmtDate(u.termsNotice.openedAt) : undefined,
                    },
              picks: u.picks,
              shareId: u.shareId,
              isAdmin: isAdminEmail(u.email),
              isSelf: u._id.toHexString() === admin?.userId,
            }}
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
