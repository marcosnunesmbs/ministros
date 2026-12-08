import Link from "next/link";

const TABS = [
  { id: "ministerios", href: "/ranking", label: "Por ministério" },
  { id: "figuras", href: "/ranking/figuras", label: "Por figura" },
] as const;

/** Alterna entre o ranking por ministério e o ranking por figura política. */
export function RankingTabs({ active }: { active: (typeof TABS)[number]["id"] }) {
  return (
    <nav aria-label="Tipo de ranking" className="mt-5 inline-flex rounded-full bg-stone-100 p-1">
      {TABS.map((t) => {
        const on = t.id === active;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              on ? "bg-white text-emerald-800 shadow-sm" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
