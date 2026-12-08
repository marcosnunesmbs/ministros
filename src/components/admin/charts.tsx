// Gráficos simples renderizados no servidor (sem biblioteca), seguindo "Storytelling com Dados"
// (Cole Nussbaumer Knaflic): tudo em cinza por padrão e cor só no que a mensagem pede (`focus`
// na cor da marca, `warn` para alertas), rótulos diretos em vez de eixos e grades, títulos que
// dizem a conclusão. Os valores ficam sempre disponíveis em texto (tooltip no hover/foco e tabela).

const nf = new Intl.NumberFormat("pt-BR");
export const fmt = (n: number, digits = 0) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);

export type Tone = "focus" | "warn" | "base";

const BAR_TONE: Record<Tone, string> = {
  focus: "bg-emerald-600",
  warn: "bg-amber-500",
  base: "bg-stone-300",
};
const TEXT_TONE: Record<Tone, string> = {
  focus: "text-emerald-700",
  warn: "text-amber-700",
  base: "text-stone-500",
};

/** Capítulo da história: numeração + pergunta que a seção responde. */
export function Chapter({ n, title, question, children }: { n: number; title: string; question: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4" aria-labelledby={`cap-${n}`}>
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-stone-200 pb-2">
        <h2 id={`cap-${n}`} className="text-lg font-bold tracking-tight">
          <span className="mr-2 tabular-nums text-stone-400">{n}.</span>
          {title}
        </h2>
        <p className="text-sm text-stone-500">{question}</p>
      </header>
      {children}
    </section>
  );
}

export interface Delta {
  text: string;
  /** "good" pinta de verde, "bad" de âmbar, "flat" fica cinza. */
  tone: "good" | "bad" | "flat";
}

export function StatTile({ label, value, hint, delta }: { label: string; value: string | number; hint?: string; delta?: Delta }) {
  const deltaClass = delta ? { good: "text-emerald-700", bad: "text-amber-700", flat: "text-stone-500" }[delta.tone] : "";
  return (
    <div className="rounded-xl bg-white p-4">
      <p className="text-xs font-medium text-stone-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight text-stone-900 tabular-nums">
        {typeof value === "number" ? nf.format(value) : value}
      </p>
      {delta && <p className={`mt-1 text-xs font-medium ${deltaClass}`}>{delta.text}</p>}
      {hint && <p className="mt-0.5 text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

/**
 * Painel com título de ação: `title` é a conclusão ("X lidera com 40%"), `subtitle` diz o que
 * está sendo medido. Assim quem bate o olho já sabe o que o gráfico quer dizer.
 */
export function Panel({ title, subtitle, children, className }: { title: React.ReactNode; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl bg-white p-5 ${className ?? ""}`}>
      <h3 className="font-semibold leading-snug text-stone-900">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Destaque de número dentro de um texto (mesma cor do dado em foco nos gráficos). */
export function Em({ children, tone = "focus" }: { children: React.ReactNode; tone?: Tone }) {
  return <strong className={`font-semibold ${TEXT_TONE[tone]}`}>{children}</strong>;
}

interface ColumnDatum {
  label: string;
  value: number;
  tooltip: string;
  tone?: Tone;
  /** Anotação fixa acima da coluna (ex.: pico). */
  note?: string;
}

/** Colunas verticais (ex.: cadastros por dia). Sem grade: só linha de base e anotações diretas. */
export function ColumnChart({ data, tableCaption, legend }: { data: ColumnDatum[]; tableCaption: string; legend?: React.ReactNode }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const ticks = new Set([0, Math.floor((data.length - 1) / 2), data.length - 1]);
  return (
    <div>
      <div className="flex h-44 items-end gap-[2px] border-b border-stone-300 pt-6">
        {data.map((d) => {
          const tone = d.tone ?? "base";
          return (
            <div key={d.label} tabIndex={0} aria-label={d.tooltip} className="group relative flex h-full flex-1 items-end outline-none">
              <div
                className={`w-full rounded-t-[3px] ${BAR_TONE[tone]} transition-opacity group-hover:opacity-80 group-focus:opacity-80`}
                style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? 2 : 0 }}
              />
              {d.note && (
                <span
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold tabular-nums ${TEXT_TONE[tone]}`}
                  style={{ bottom: `calc(${(d.value / max) * 100}% + 2px)` }}
                >
                  {d.note}
                </span>
              )}
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-stone-900 px-2 py-1 text-xs text-white shadow group-hover:block group-focus:block">
                {d.tooltip}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex text-[10px] text-stone-500">
        {data.map((d, i) => (
          <span key={d.label} className={`flex-1 ${i === data.length - 1 ? "text-right" : i === 0 ? "" : "text-center"}`}>
            {ticks.has(i) ? d.label : ""}
          </span>
        ))}
      </div>
      {legend && <div className="mt-2 text-xs text-stone-500">{legend}</div>}
      <details className="mt-2 text-xs text-stone-600">
        <summary className="cursor-pointer text-stone-500 hover:text-stone-800">Ver dados em tabela</summary>
        <table className="mt-2 w-full max-w-xs">
          <caption className="sr-only">{tableCaption}</caption>
          <tbody>
            {data.map((d) => (
              <tr key={d.label} className="border-b border-stone-100">
                <td className="py-0.5">{d.label}</td>
                <td className="py-0.5 text-right tabular-nums">{nf.format(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

interface BarRow {
  key: string;
  label: React.ReactNode;
  value: number;
  /** Texto do valor à direita (ex.: "12 · 40%"). */
  valueText?: string;
  /** Cinza por padrão; `focus`/`warn` só nas linhas que contam a história. */
  tone?: Tone;
}

/** Barras horizontais com rótulo e valor diretos. */
export function BarList({ rows, max, empty }: { rows: BarRow[]; max?: number; empty?: string }) {
  if (rows.length === 0) return <p className="text-sm text-stone-500">{empty ?? "Sem dados ainda."}</p>;
  const top = Math.max(1, max ?? Math.max(...rows.map((r) => r.value)));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => {
        const tone = r.tone ?? "base";
        return (
          <li key={r.key}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className={`min-w-0 truncate ${tone === "base" ? "text-stone-600" : "font-medium text-stone-900"}`}>{r.label}</span>
              <span className={`shrink-0 tabular-nums ${tone === "base" ? "text-stone-500" : `font-semibold ${TEXT_TONE[tone]}`}`}>
                {r.valueText ?? nf.format(r.value)}
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
              <div className={`h-full rounded-full ${BAR_TONE[tone]}`} style={{ width: `${(r.value / top) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export interface FunnelStep {
  label: string;
  value: number;
}

/**
 * Funil: cada etapa em relação à primeira (largura) e à anterior (% que seguiu). A maior perda
 * entre etapas fica em âmbar, com a anotação de quantos ficaram pelo caminho.
 */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const base = Math.max(1, steps[0]?.value ?? 0);
  const drops = steps.map((s, i) => (i === 0 ? -1 : steps[i - 1].value - s.value));
  const worst = drops.reduce((w, d, i) => (d > (drops[w] ?? -1) ? i : w), -1);
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => {
        const prev = steps[i - 1]?.value ?? 0;
        const isWorst = i === worst && drops[i] > 0;
        const tone: Tone = i === steps.length - 1 ? "focus" : isWorst ? "warn" : "base";
        return (
          <li key={s.label}>
            {i > 0 && (
              <p className={`mb-1 text-xs ${isWorst ? "font-semibold text-amber-700" : "text-stone-500"}`}>
                ↓ {prev ? fmt((s.value / prev) * 100) : 0}% seguiram
                {drops[i] > 0 && ` · ${fmt(drops[i])} ficaram pelo caminho`}
                {isWorst && " (maior perda)"}
              </p>
            )}
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className={tone === "base" ? "text-stone-600" : "font-medium text-stone-900"}>{s.label}</span>
              <span className="shrink-0 tabular-nums text-stone-600">
                <span className="font-semibold text-stone-900">{fmt(s.value)}</span> · {fmt((s.value / base) * 100)}%
              </span>
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-full bg-stone-100">
              <div className={`h-full rounded-full ${BAR_TONE[tone]}`} style={{ width: `${(s.value / base) * 100}%`, minWidth: s.value ? 4 : 0 }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
