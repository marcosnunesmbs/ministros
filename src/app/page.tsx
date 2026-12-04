import Link from "next/link";
import { getSession } from "@/lib/auth";
import { MINISTRIES } from "@/data/ministries";

export default async function Home() {
  const session = await getSession();

  return (
    <div className="mx-auto max-w-6xl px-4">
      <section className="py-16 sm:py-24 grid gap-10 lg:grid-cols-[1.2fr_1fr] items-center">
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

        <ol className="grid gap-3">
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
      </section>
    </div>
  );
}
