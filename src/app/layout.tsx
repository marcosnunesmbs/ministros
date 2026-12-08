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
import { SiteFooter } from "@/components/SiteFooter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { themeInitScript } from "@/lib/theme";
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
    // suppressHydrationWarning: o script abaixo pode pôr a classe "dark" antes da hidratação.
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased min-h-screen flex flex-col`}>
        <header className="border-b border-stone-200 bg-white/80 backdrop-blur sticky top-0 z-30">
          <div className="relative mx-auto max-w-6xl px-4 h-14 flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <Logo size={28} />
              <span className="truncate">Time de Ministros</span>
            </Link>
            <div className="flex items-center gap-1">
              <ThemeToggle />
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
          </div>
        </header>
        <FieldBackdrop />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        {/* VLibras (gov.br): tradução do conteúdo para Libras. O script se inicializa sozinho. */}
        <Script src="https://vlibras.gov.br/app/vlibras-plugin.js" strategy="afterInteractive" />
        {/* Umami (stats.mnunes.xyz): audiência agregada, sem cookies. Só conta no domínio de produção
            e ignora o painel /admin. */}
        <Script id="umami-before-send" strategy="beforeInteractive">
          {`window.umamiBeforeSend=function(t,p){return p&&typeof p.url==="string"&&/^\\/admin(\\/|\\?|$)/.test(p.url)?false:p};`}
        </Script>
        <Script
          src="https://stats.mnunes.xyz/script.js"
          data-website-id="8bc53f67-b552-43db-9159-9553bb0c45bd"
          data-domains="timedeministros.midcast.com.br"
          data-before-send="umamiBeforeSend"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
