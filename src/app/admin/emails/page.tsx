import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { getAppUrl } from "@/lib/url";
import { renderPasswordResetEmail, renderTermsUpdateEmail, renderWelcomeEmail, type RenderedEmail } from "@/lib/email";
import { CURRENT_TERMS, TERMS_HISTORY, termsChangesSince } from "@/lib/legal";

export const metadata: Metadata = pageMetadata({
  title: "Admin · Prévia de e-mails",
  description: "Prévia dos e-mails transacionais (só em desenvolvimento).",
  path: "/admin/emails",
  noindex: true,
});
export const dynamic = "force-dynamic";

/** Só em desenvolvimento: em produção a página não existe (o layout do admin já exige admin). */
const EMAIL_PREVIEW_ENABLED = process.env.NODE_ENV === "development";

interface Template {
  id: string;
  label: string;
  when: string;
  render: (ctx: { appUrl: string; name?: string }) => RenderedEmail;
}

const TEMPLATES: Template[] = [
  {
    id: "boas-vindas",
    label: "Boas-vindas",
    when: "Logo após o cadastro, ou pelo admin para quem ainda não recebeu.",
    render: ({ appUrl, name }) => renderWelcomeEmail({ appUrl, name }),
  },
  {
    id: "redefinir-senha",
    label: "Redefinir senha",
    when: "Em “Esqueci minha senha” ou pelo admin (“Enviar link de senha”).",
    render: ({ appUrl, name }) =>
      renderPasswordResetEmail({
        name,
        link: `${appUrl}/redefinir-senha?token=exemplo-de-token`,
        expiresInMinutes: 60,
      }),
  },
  {
    id: "termos-atualizados",
    label: "Atualização dos termos",
    when: "Pelo admin, em Usuários, para quem aceitou uma versão anterior dos termos.",
    render: ({ appUrl, name }) =>
      renderTermsUpdateEmail({
        name,
        appUrl,
        link: `${appUrl}/termos/atualizacao?t=exemplo-de-token`,
        versionLabel: CURRENT_TERMS.label,
        // Exemplo: quem aceitou a versão anterior à vigente.
        changes: termsChangesSince(TERMS_HISTORY[TERMS_HISTORY.length - 2]?.version).flatMap((v) => v.changes),
      }),
  },
];

const WIDTHS = { desktop: { label: "Desktop", px: 720 }, mobile: { label: "Celular", px: 375 } } as const;
type Width = keyof typeof WIDTHS;

type SearchParams = Promise<{ email?: string; ver?: string; largura?: string; nome?: string }>;

export default async function EmailPreviewPage({ searchParams }: { searchParams: SearchParams }) {
  if (!EMAIL_PREVIEW_ENABLED) notFound();

  const sp = await searchParams;
  const template = TEMPLATES.find((t) => t.id === sp.email) ?? TEMPLATES[0];
  const view = sp.ver === "texto" ? "texto" : "html";
  const width: Width = sp.largura === "mobile" ? "mobile" : "desktop";
  const name = sp.nome === "" ? undefined : (sp.nome ?? "Maria").slice(0, 60);

  const email = template.render({ appUrl: await getAppUrl(), name });
  // Links abrem em nova aba em vez de navegar dentro do iframe.
  const srcDoc = email.html.replace("<head>", '<head><base target="_blank">');

  const href = (patch: Partial<{ email: string; ver: string; largura: string; nome: string }>) => {
    const p = new URLSearchParams();
    const next = { email: template.id, ver: view, largura: width, nome: sp.nome, ...patch };
    if (next.email !== TEMPLATES[0].id) p.set("email", next.email);
    if (next.ver !== "html") p.set("ver", next.ver);
    if (next.largura !== "desktop") p.set("largura", next.largura);
    if (next.nome !== undefined) p.set("nome", next.nome);
    const s = p.toString();
    return `/admin/emails${s ? `?${s}` : ""}`;
  };

  const pill = (active: boolean) =>
    `rounded-full px-3 py-1 text-sm font-medium ${
      active ? "bg-emerald-700 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
    }`;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Prévia de e-mails</h1>
        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-amber-800">
          só em desenvolvimento
        </span>
      </div>
      <p className="mt-1 text-stone-600">
        Renderiza os e-mails com o mesmo código do envio, com dados de exemplo. Nada é enviado.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[16rem_1fr]">
        <aside className="space-y-4">
          <ul className="space-y-2">
            {TEMPLATES.map((t) => {
              const active = t.id === template.id;
              return (
                <li key={t.id}>
                  <Link
                    href={href({ email: t.id })}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-xl border p-3 ${
                      active ? "border-emerald-300 bg-emerald-50" : "border-stone-200 bg-white hover:bg-stone-50"
                    }`}
                  >
                    <span className="font-medium">{t.label}</span>
                    <span className="mt-0.5 block text-xs text-stone-500">{t.when}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <form action="/admin/emails" className="rounded-xl border border-stone-200 bg-white p-3">
            {template.id !== TEMPLATES[0].id && <input type="hidden" name="email" value={template.id} />}
            {view !== "html" && <input type="hidden" name="ver" value={view} />}
            {width !== "desktop" && <input type="hidden" name="largura" value={width} />}
            <label className="text-xs font-medium uppercase tracking-wide text-stone-500" htmlFor="nome">
              Nome do destinatário
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="nome"
                name="nome"
                defaultValue={name ?? ""}
                placeholder="(sem nome)"
                maxLength={60}
                className="min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-sm"
              />
              <button className="rounded-md border border-stone-300 bg-white px-2 py-1 text-sm hover:bg-stone-50">
                Aplicar
              </button>
            </div>
            <p className="mt-1 text-xs text-stone-500">Deixe vazio para ver a saudação sem nome.</p>
          </form>
        </aside>

        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={href({ ver: "html" })} className={pill(view === "html")}>
              HTML
            </Link>
            <Link href={href({ ver: "texto" })} className={pill(view === "texto")}>
              Texto puro
            </Link>
            {view === "html" && (
              <>
                <span className="mx-1 h-5 w-px bg-stone-200" aria-hidden />
                {(Object.keys(WIDTHS) as Width[]).map((w) => (
                  <Link key={w} href={href({ largura: w })} className={pill(width === w)}>
                    {WIDTHS[w].label}
                  </Link>
                ))}
              </>
            )}
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-stone-200 bg-white">
            <div className="border-b border-stone-100 px-4 py-3 text-sm">
              <p>
                <span className="text-stone-500">Assunto:</span> <strong>{email.subject}</strong>
              </p>
              <p className="mt-0.5 text-stone-500">Para: {name ? `${name} <pessoa@exemplo.com>` : "pessoa@exemplo.com"}</p>
            </div>
            {view === "html" ? (
              // O e-mail tem fundo próprio (claro), igual ao que aparece na caixa de entrada.
              <div className="overflow-x-auto bg-stone-100 p-4">
                <iframe
                  title={`Prévia: ${template.label}`}
                  srcDoc={srcDoc}
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  className="mx-auto block h-[80vh] max-w-full rounded-lg bg-white shadow-sm"
                  style={{ width: WIDTHS[width].px }}
                />
              </div>
            ) : (
              <pre className="max-h-[80vh] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-sm text-stone-800">
                {email.text}
              </pre>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
