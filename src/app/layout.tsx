import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { getCurrentUser } from "@/lib/currentUser";
import { isAdminEmail } from "@/lib/admin";
import { BRAND, SITE_AUTHOR, SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME } from "@/lib/brand";
import { getSiteUrl } from "@/lib/siteUrl";
import { Logo } from "@/components/Logo";
import { SiteNav } from "@/components/SiteNav";
import { FieldBackdrop } from "@/components/FieldBackdrop";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: await getSiteUrl(),
    title: { default: `${SITE_NAME}: monte o time do Lula`, template: `%s · ${SITE_NAME}` },
    description: SITE_DESCRIPTION,
    applicationName: SITE_NAME,
    keywords: SITE_KEYWORDS,
    authors: [SITE_AUTHOR],
    creator: SITE_AUTHOR.name,
    publisher: SITE_AUTHOR.name,
    category: "entertainment",
    formatDetection: { email: false, telephone: false, address: false },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: SITE_NAME,
      title: `${SITE_NAME}: monte o time do Lula`,
      description: SITE_DESCRIPTION,
    },
    twitter: {
      card: "summary_large_image",
      title: `${SITE_NAME}: monte o time do Lula`,
      description: SITE_DESCRIPTION,
    },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  themeColor: BRAND.green,
  colorScheme: "light",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user } = await getCurrentUser();

  return (
    <html lang="pt-BR">
      <body suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased min-h-screen flex flex-col`}>
        <header className="border-b border-stone-200 bg-white/80 backdrop-blur sticky top-0 z-30">
          <div className="relative mx-auto max-w-6xl px-4 h-14 flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <Logo size={28} />
              <span className="truncate">Time de Ministros</span>
            </Link>
            <SiteNav
              user={
                user
                  ? {
                      label: user.name ? user.name.split(" ")[0] : "Minha conta",
                      email: user.email,
                      isAdmin: isAdminEmail(user.email),
                      termsPending: user.termsPending,
                    }
                  : null
              }
            />
          </div>
        </header>
        <FieldBackdrop />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-stone-200 py-6 text-center text-xs text-stone-500">
          <p className="mb-2 flex justify-center gap-4">
            <Link href="/termos" className="hover:text-emerald-700 hover:underline">
              Termos de uso
            </Link>
            <Link href="/privacidade" className="hover:text-emerald-700 hover:underline">
              Política de privacidade
            </Link>
          </p>
          <p>Projeto lúdico e não oficial. Sem vínculo com o Governo Federal. |
            Desenvolvido por{" "}
            <a
              href="https://mnunes.xyz/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-emerald-700 hover:underline"
            >
              mnunes.xyz</a>
              | Idealizado por {" "}
              <a
              href="https://www.midcast.com.br/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-emerald-700 hover:underline"
            >
              Midcast
            
            </a>
          </p>
        </footer>
        {/* VLibras (gov.br): tradução do conteúdo para Libras. O script se inicializa sozinho. */}
        <Script src="https://vlibras.gov.br/app/vlibras-plugin.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
