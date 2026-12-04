// Gráficos simples renderizados no servidor (sem biblioteca): uma série por gráfico,
// na cor da marca; valores sempre disponíveis em texto (tooltip no hover/foco e tabela).

const nf = new Intl.NumberFormat("pt-BR");
export const fmt = (n: number, digits = 0) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);

export function StatTile({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight text-stone-900 tabular-nums">
        {typeof value === "number" ? nf.format(value) : value}
      </p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

export function Panel({ title, subtitle, children, className }: { title: string; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-stone-200 bg-white p-5 ${className ?? ""}`}>
      <h2 className="font-semibold">{title}</h2>
      {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

interface ColumnDatum {
  label: string;
  value: number;
  tooltip: string;
}

/** Colunas verticais (ex.: cadastros por dia). Rótulos do eixo X só no início, meio e fim. */
export function ColumnChart({ data, tableCaption }: { data: ColumnDatum[]; tableCaption: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const ticks = new Set([0, Math.floor((data.length - 1) / 2), data.length - 1]);
  return (
    <div>
      <div className="relative">
        {/* Grade recessiva: topo (máximo) e meio */}
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-stone-200" />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-stone-100" />
        <span className="pointer-events-none absolute -top-2 right-0 bg-white pl-1 text-[10px] text-stone-400 tabular-nums">
          {nf.format(max)}
        </span>
        <div className="flex h-40 items-end gap-[2px] border-b border-stone-300">
          {data.map((d) => (
            <div
              key={d.label}
              tabIndex={0}
              aria-label={d.tooltip}
              className="group relative flex h-full flex-1 items-end outline-none"
            >
              <div
                className="w-full rounded-t-[4px] bg-emerald-600 transition-colors group-hover:bg-emerald-800 group-focus:bg-emerald-800"
                style={{ height: `${(d.value / max) * 100}%` }}
              />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-stone-900 px-2 py-1 text-xs text-white shadow group-hover:block group-focus:block">
                {d.tooltip}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1 flex text-[10px] text-stone-500">
        {data.map((d, i) => (
          <span key={d.label} className={`flex-1 ${i === data.length - 1 ? "text-right" : i === 0 ? "" : "text-center"}`}>
            {ticks.has(i) ? d.label : ""}
          </span>
        ))}
      </div>
      <details className="mt-3 text-xs text-stone-600">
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
}

/** Barras horizontais com rótulo e valor diretos. */
export function BarList({ rows, max, empty }: { rows: BarRow[]; max?: number; empty?: string }) {
  if (rows.length === 0) return <p className="text-sm text-stone-500">{empty ?? "Sem dados ainda."}</p>;
  const top = Math.max(1, max ?? Math.max(...rows.map((r) => r.value)));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{r.label}</span>
            <span className="shrink-0 text-stone-600 tabular-nums">{r.valueText ?? nf.format(r.value)}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
            <div className="h-full rounded-full bg-emerald-600" style={{ width: `${(r.value / top) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
