import type { Metadata } from "next";
import Link from "next/link";
import { SITE_AUTHOR, SITE_DESCRIPTION, SITE_NAME } from "@/lib/brand";
import { pageMetadata } from "@/lib/seo";
import { getSiteUrl } from "@/lib/siteUrl";
import { LulaCoach } from "@/components/lula/LulaCoach";
import { getCurrentUser } from "@/lib/currentUser";
import { MINISTRIES } from "@/data/ministries";

export const metadata: Metadata = pageMetadata({
  title: `${SITE_NAME}: monte o time do Lula`,
  absoluteTitle: true,
  description: SITE_DESCRIPTION,
  path: "/",
  ownImage: true,
});

async function jsonLd(): Promise<string> {
  const base = (await getSiteUrl()).origin;
  const data = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${base}/`,
    description: SITE_DESCRIPTION,
    inLanguage: "pt-BR",
    image: `${base}/opengraph-image`,
    author: { "@type": "Person", name: SITE_AUTHOR.name, url: SITE_AUTHOR.url },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: `${base}/icon/512`, width: 512, height: 512 },
    },
  };
  // Evita fechar a tag <script> por acidente.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default async function Home({ searchParams }: { searchParams: Promise<{ conta?: string }> }) {
  const { conta } = await searchParams;
  const { user: session } = await getCurrentUser();
  const ld = await jsonLd();

  return (
    <div className="mx-auto max-w-6xl px-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      {conta === "excluida" && (
        <p role="status" className="mt-6 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Sua conta foi excluída, junto com seu time e seus dados. Obrigado por ter participado!
        </p>
      )}
      <section className="grid grid-cols-1 items-center gap-6 py-16 sm:py-24 lg:grid-cols-[3fr_1fr] lg:gap-0">
        <div>
          <p className="text-sm font-medium uppercase tracking-widest text-emerald-700">Escalação ministerial</p>
          <h1 className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight text-balance">
            Se a escolha fosse sua, quem estaria no time do Lula?
          </h1>
          <p className="mt-5 text-lg text-stone-600 max-w-xl text-pretty">
            São {MINISTRIES.length} ministérios. Escolha uma figura política para cada um, salve seu time e
            compartilhe o link. No ranking você vê quem a galera mais escalou.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={session ? "/montar" : "/cadastro"}
              className="rounded-lg bg-emerald-700 px-5 py-3 font-medium text-white hover:bg-emerald-800"
            >
              {session ? "Continuar meu time" : "Montar meu time"}
            </Link>
            <Link
              href="/ranking"
              className="rounded-lg border border-stone-300 bg-white px-5 py-3 font-medium hover:bg-stone-50"
            >
              Ver ranking
            </Link>
          </div>
        </div>

        <LulaCoach autoplay className="mx-auto h-64 w-48 sm:h-80 sm:w-60 lg:mx-0 lg:-ml-36 lg:justify-self-start" />
      </section>

      <ol className="grid grid-cols-1 gap-3 pb-16 sm:grid-cols-3">
        {[
          ["Crie sua conta", "Só e-mail e senha."],
          ["Escale cada ministério", "Busque no catálogo ou sugira um nome novo."],
          ["Compartilhe", "Seu time ganha um link público."],
        ].map(([title, desc], i) => (
          <li key={title} className="flex gap-4 rounded-xl border border-stone-200 bg-white p-5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-300 font-bold text-emerald-900">
              {i + 1}
            </span>
            <div>
              <p className="font-semibold">{title}</p>
              <p className="text-sm text-stone-600">{desc}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
