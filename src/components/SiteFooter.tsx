import Link from "next/link";
import { Logo } from "./Logo";

const MIDCAST_URL = "https://www.midcast.com.br/";
const MIDCAST_LOGO =
  "https://image.simplecastcdn.com/images/b62e2e1c-b30a-414b-9d0c-f7b242d23213/244f58f2-135e-441c-9ffd-a40f67fa3013/640x640/1.jpg";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const MIDCAST_LINKS = [
  {
    label: "Spotify",
    href: "https://open.spotify.com/show/47Mek0zIIrjMv5Emc6wb6G",
    icon: (
      <g {...stroke}>
        <circle cx="12" cy="12" r="10" />
        <path d="M7 9.6c3.4-1 7-.6 10 1.1M7.6 12.9c2.9-.8 5.7-.4 8.1 1M8.2 16c2.3-.6 4.4-.3 6.2.7" />
      </g>
    ),
  },
  {
    label: "Instagram",
    href: "https://instagram.com/podcastmid",
    icon: (
      <g {...stroke}>
        <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <path d="M17.5 6.5h.01" />
      </g>
    ),
  },
  {
    label: "Bluesky",
    href: "https://bsky.app/profile/midcast.com.br",
    icon: (
      <path
        fill="currentColor"
        d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z"
      />
    ),
  },
  {
    label: "Feed RSS",
    href: "https://feeds.simplecast.com/kfPT8_s8",
    icon: (
      <g {...stroke}>
        <path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16" />
        <circle cx="5" cy="19" r="1" />
      </g>
    ),
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-white/70 backdrop-blur">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm">
            <Link href="/" className="inline-flex items-center gap-2 font-semibold tracking-tight">
              <Logo size={28} />
              <span>Time de Ministros</span>
            </Link>
            <p className="mt-3 text-sm text-stone-600">
              Monte o seu time de ministros e veja quem a galera mais escalou.
            </p>
            <p className="mt-2 text-xs text-stone-500">
              Projeto lúdico e não oficial. Sem vínculo com o Governo Federal.
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:min-w-72">
            <p className="text-xs font-medium uppercase tracking-widest text-emerald-700">Idealizado por</p>
            <a
              href={MIDCAST_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-3 text-lg font-bold tracking-tight hover:text-emerald-700"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- logo externa (CDN do Simplecast) */}
              <img
                src={MIDCAST_LOGO}
                alt=""
                width={44}
                height={44}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 rounded-xl bg-stone-100 object-cover shadow-sm ring-1 ring-stone-200"
              />
              Midcast
            </a>
            <p className="mt-3 text-sm text-stone-600">Ouça e acompanhe o podcast:</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {MIDCAST_LINKS.map((l) => (
                <li key={l.label}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Midcast no ${l.label}`}
                    title={l.label}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-stone-700 transition hover:-translate-y-0.5 hover:bg-emerald-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/40"
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
                      {l.icon}
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-stone-200 pt-6 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="Links legais" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/termos" className="hover:text-emerald-700">
              Termos de uso
            </Link>
            <Link href="/privacidade" className="hover:text-emerald-700">
              Política de privacidade
            </Link>
          </nav>
          <p>
            © {new Date().getFullYear()} · Desenvolvido por{" "}
            <a
              href="https://mnunes.xyz/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-emerald-700 hover:underline"
            >
              mnunes.xyz
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
