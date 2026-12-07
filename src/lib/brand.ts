// Identidade visual: cores, textos e o logo (monograma "TM" com estrela),
// usados no header, nos ícones, no manifest e nas imagens de compartilhamento.

export const SITE_NAME = "Time de Ministros";
export const SITE_SHORT_NAME = "Time de Ministros";
export const SITE_TAGLINE = "Monte o seu time ministerial para o governo Lula";
export const SITE_DESCRIPTION =
  "Escale uma figura política para cada um dos ministérios do governo Lula, compartilhe o seu time com um link e veja no ranking quem a galera mais escolheu.";
export const SITE_KEYWORDS = [
  "time de ministros",
  "ministérios",
  "governo Lula",
  "escalação ministerial",
  "ministros do Brasil",
  "política brasileira",
  "Esplanada dos Ministérios",
  "ranking",
];
export const SITE_AUTHOR = { name: "mnunes", url: "https://mnunes.xyz/" };

/** Idealizadores do projeto: usado no rodapé do site e dos e-mails. */
export const MIDCAST = {
  name: "Midcast",
  url: "https://www.midcast.com.br/",
  logo: "https://image.simplecastcdn.com/images/b62e2e1c-b30a-414b-9d0c-f7b242d23213/244f58f2-135e-441c-9ffd-a40f67fa3013/640x640/1.jpg",
  links: {
    spotify: "https://open.spotify.com/show/47Mek0zIIrjMv5Emc6wb6G",
    instagram: "https://instagram.com/podcastmid",
    bluesky: "https://bsky.app/profile/midcast.com.br",
    rss: "https://feeds.simplecast.com/kfPT8_s8",
  },
} as const;

export const BRAND = {
  green: "#047857", // emerald-700
  greenDark: "#064e3b", // emerald-900
  greenDeep: "#022c22", // emerald-950
  gold: "#fcd34d", // amber-300
  cream: "#fafaf9", // stone-50
  white: "#ffffff",
};

/** Monograma "TM" com estrela centralizada, em caminhos vetoriais (não depende de fonte), num quadro 64×64. */
const MARK = `<g transform="translate(0 5)">
  <path fill="${BRAND.gold}" d="M10 20h20v6h-7v22h-6V26h-7z"/>
  <path fill="${BRAND.gold}" d="M33 48V20h6l5 13 5-13h6v28h-6V32l-3.5 9h-3L39 32v16z"/>
  <polygon fill="${BRAND.white}" points="32.00,6.30 33.29,9.72 36.95,9.89 34.09,12.18 35.06,15.71 32.00,13.70 28.94,15.71 29.91,12.18 27.05,9.89 30.71,9.72"/></g>`;

interface LogoOptions {
  /** Cantos arredondados (favicon, header). Ícones de app usam o quadro inteiro. */
  rounded?: boolean;
  /** Fração do quadro ocupada pelo monograma (ícone "maskable" precisa de ~0,7). */
  scale?: number;
}

export function logoSvg({ rounded = true, scale = 1 }: LogoOptions = {}): string {
  const offset = (64 * (1 - scale)) / 2;
  const mark = scale === 1 ? MARK : `<g transform="translate(${offset} ${offset}) scale(${scale})">${MARK}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rounded ? 14 : 0}" fill="${BRAND.green}"/>${mark}</svg>`;
}

export function logoDataUri(opts?: LogoOptions): string {
  return `data:image/svg+xml;base64,${Buffer.from(logoSvg(opts)).toString("base64")}`;
}
