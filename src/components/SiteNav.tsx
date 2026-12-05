"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/app/actions/auth";

interface Props {
  user: { label: string; email: string; isAdmin: boolean; termsPending?: boolean } | null;
}

interface Item {
  href: string;
  label: string;
  title?: string;
  tone?: "admin" | "primary";
  /** Mostra a bolinha vermelha de pendência. */
  alert?: boolean;
}

function AlertDot({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`inline-block h-2 w-2 shrink-0 rounded-full bg-red-600 ring-2 ring-white ${className}`} />
  );
}

/** Navegação do topo: links em linha a partir de sm; menu sanfona no celular. */
export function SiteNav({ user }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const items: Item[] = [
    { href: "/ranking", label: "Ranking" },
    ...(user
      ? [
          ...(user.isAdmin ? [{ href: "/admin", label: "Admin", tone: "admin" as const }] : []),
          { href: "/montar", label: "Meu time" },
          {
            href: user.termsPending ? "/conta#termos" : "/conta",
            label: user.label,
            title: user.termsPending ? `${user.email} · pendência: aceite dos termos` : user.email,
            alert: user.termsPending,
          },
        ]
      : [
          { href: "/login", label: "Entrar" },
          { href: "/cadastro", label: "Criar conta", tone: "primary" as const },
        ]),
  ];

  // Fecha ao navegar, ao apertar Esc e ao clicar fora.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const isActive = (href: string) => {
    const path = href.split("#")[0];
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  const desktopClass = (item: Item) => {
    if (item.tone === "primary") return "rounded-md bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800";
    const base = "max-w-40 truncate rounded-md px-3 py-1.5";
    if (item.tone === "admin") return `${base} font-medium text-emerald-700 hover:bg-emerald-50`;
    return `${base} hover:bg-stone-100 ${isActive(item.href) ? "bg-stone-100 font-medium" : ""}`;
  };

  return (
    <>
      {/* Desktop / tablet */}
      <nav aria-label="Principal" className="hidden items-center gap-1 text-sm sm:flex">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            title={item.title}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={`${desktopClass(item)} ${item.alert ? "inline-flex items-center gap-1.5" : ""}`}
          >
            {item.label}
            {item.alert && (
              <>
                <AlertDot />
                <span className="sr-only">(pendência)</span>
              </>
            )}
          </Link>
        ))}
        {user && (
          <form action={logoutAction}>
            <button className="rounded-md px-3 py-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800">Sair</button>
          </form>
        )}
      </nav>

      {/* Celular */}
      <div className="flex items-center gap-2 sm:hidden">
        {!user && (
          <Link href="/cadastro" className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white">
            Criar conta
          </Link>
        )}
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Fechar menu" : user?.termsPending ? "Abrir menu (há uma pendência na sua conta)" : "Abrir menu"}
          className="relative flex h-10 w-10 items-center justify-center rounded-lg text-stone-700 hover:bg-stone-100"
        >
          {user?.termsPending && !open && <AlertDot className="absolute right-1.5 top-1.5" />}
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {open && (
        <div
          ref={panelRef}
          id="mobile-menu"
          className="absolute inset-x-0 top-full border-b border-stone-200 bg-white shadow-lg sm:hidden"
        >
          <nav aria-label="Principal" className="mx-auto flex max-w-6xl flex-col px-4 py-3 text-base">
            {user && (
              <p className="truncate px-3 pb-2 text-xs text-stone-500" title={user.email}>
                Conectado como {user.email}
              </p>
            )}
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`rounded-lg px-3 py-3 ${
                  isActive(item.href) ? "bg-emerald-50 font-semibold text-emerald-800" : "hover:bg-stone-100"
                } ${item.tone === "admin" ? "text-emerald-700" : ""}`}
              >
                <span className="inline-flex items-center gap-2">
                  {item.href.startsWith("/conta") ? "Minha conta" : item.label}
                  {item.alert && (
                    <>
                      <AlertDot />
                      <span className="text-xs font-normal text-red-700">pendência</span>
                    </>
                  )}
                </span>
              </Link>
            ))}
            {user && (
              <form action={logoutAction} className="mt-1 border-t border-stone-100 pt-2">
                <button className="w-full rounded-lg px-3 py-3 text-left text-stone-600 hover:bg-stone-100">Sair</button>
              </form>
            )}
          </nav>
        </div>
      )}
    </>
  );
}
