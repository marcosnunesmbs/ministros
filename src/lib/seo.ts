import type { Metadata } from "next";
import { SITE_NAME, SITE_TAGLINE } from "./brand";

// Imagem padrão (src/app/opengraph-image.tsx), para rotas sem opengraph-image próprio.
const DEFAULT_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: `${SITE_NAME}: ${SITE_TAGLINE}` };

interface PageSeo {
  title: string;
  description: string;
  /** Caminho canônico (ex.: "/ranking"). */
  path: string;
  /** Páginas privadas ou utilitárias: fora dos buscadores. */
  noindex?: boolean;
  /** Título absoluto (sem o sufixo " · Time de Ministros"). */
  absoluteTitle?: boolean;
  /** A rota tem o próprio arquivo opengraph-image (home, ranking, time): não repetir a padrão. */
  ownImage?: boolean;
}

/**
 * Metadados de uma página com Open Graph e Twitter coerentes.
 * (No Next, og:title não herda o <title> da página: precisa ser repetido.)
 * Ao definir openGraph, a imagem herdada da raiz se perde: por isso a padrão é repetida aqui.
 */
export function pageMetadata({ title, description, path, noindex, absoluteTitle, ownImage }: PageSeo): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} · ${SITE_NAME}`;
  const images = ownImage ? {} : { images: [DEFAULT_IMAGE] };
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      url: path,
      ...images,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, ...images },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}
