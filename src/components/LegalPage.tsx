import type { ReactNode } from "react";
import { SITE_AUTHOR } from "@/lib/brand";
import { TERMS_UPDATED_LABEL } from "@/lib/legal";

/** Layout de leitura das páginas legais (Termos e Privacidade). */
export function LegalPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-10">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-stone-500">Última atualização: {TERMS_UPDATED_LABEL}</p>
        <div className="mt-6 text-stone-700">{intro}</div>
        <div className="legal mt-8 space-y-8 text-[15px] leading-relaxed text-stone-700">{children}</div>
      </div>
    </article>
  );
}

export function LegalSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 space-y-3">
      <h2 className="text-lg font-semibold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5 marker:text-emerald-700">{children}</ul>;
}

/** Canal de contato do controlador: e-mail em PRIVACY_CONTACT_EMAIL, ou o site do responsável. */
export function ContactLink() {
  const email = process.env.PRIVACY_CONTACT_EMAIL?.trim();
  return email ? (
    <a href={`mailto:${email}`} className="font-medium text-emerald-700 underline hover:no-underline">
      {email}
    </a>
  ) : (
    <a href={SITE_AUTHOR.url} target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 underline hover:no-underline">
      {SITE_AUTHOR.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
    </a>
  );
}
