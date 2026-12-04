import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { getSession } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { logoutAction } from "./actions/auth";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Time de Ministros", template: "%s · Time de Ministros" },
  description: "Monte o seu time ministerial para o governo Lula: uma figura política para cada ministério.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();

  return (
    <html lang="pt-BR">
      <body suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased min-h-screen flex flex-col`}>
        <header className="border-b border-stone-200 bg-white/80 backdrop-blur sticky top-0 z-30">
          <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-emerald-700 text-amber-300 text-sm font-bold">
                TM
              </span>
              <span>Time de Ministros</span>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link href="/ranking" className="rounded-md px-3 py-1.5 hover:bg-stone-100">
                Ranking
              </Link>
              {session ? (
                <>
                  {isAdminEmail(session.email) && (
                    <Link href="/admin" className="rounded-md px-3 py-1.5 font-medium text-emerald-700 hover:bg-emerald-50">
                      Admin
                    </Link>
                  )}
                  <Link href="/montar" className="rounded-md px-3 py-1.5 hover:bg-stone-100">
                    Meu time
                  </Link>
                  <form action={logoutAction}>
                    <button className="rounded-md px-3 py-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800">
                      Sair
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login" className="rounded-md px-3 py-1.5 hover:bg-stone-100">
                    Entrar
                  </Link>
                  <Link
                    href="/cadastro"
                    className="rounded-md bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
                  >
                    Criar conta
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-stone-200 py-6 text-center text-xs text-stone-500">
          Projeto lúdico e não oficial. Sem vínculo com o Governo Federal.
        </footer>
      </body>
    </html>
  );
}
