import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/siteUrl";

// Só páginas públicas e estáveis. Times compartilhados não entram: são muitos e pessoais.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await getSiteUrl();
  const url = (path: string) => new URL(path, base).toString();
  const now = new Date();
  return [
    { url: url("/"), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: url("/ranking"), lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: url("/ranking/figuras"), lastModified: now, changeFrequency: "hourly", priority: 0.7 },
    { url: url("/cadastro"), lastModified: now, changeFrequency: "yearly", priority: 0.5 },
    { url: url("/login"), lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: url("/termos"), lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: url("/privacidade"), lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
}
