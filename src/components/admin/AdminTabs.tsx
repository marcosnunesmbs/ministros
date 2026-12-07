"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Painel" },
  { href: "/admin/usuarios", label: "Usuários" },
  { href: "/admin/figuras", label: "Figuras políticas" },
  // Prévia de e-mails só existe em desenvolvimento (a página dá 404 em produção).
  ...(process.env.NODE_ENV === "development" ? [{ href: "/admin/emails", label: "E-mails (dev)" }] : []),
];

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Seções do admin" className="-mb-px flex gap-1 overflow-x-auto">
      {TABS.map((t) => {
        const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
              active ? "border-emerald-700 text-emerald-800" : "border-transparent text-stone-500 hover:text-stone-800"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
