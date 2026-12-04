"use client";

import { useState } from "react";

/** Recebe só o caminho; o link completo usa o endereço que a pessoa está acessando (porta e domínio corretos). */
export function ShareButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = new URL(path, window.location.origin).toString();
    try {
      if (navigator.share && /Mobi/i.test(navigator.userAgent)) {
        await navigator.share({ title: "Meu time de ministros", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // usuário cancelou o share ou clipboard indisponível
    }
  }

  return (
    <div className="flex items-center gap-2">
      <a href={path} target="_blank" rel="noreferrer" className="text-sm text-stone-600 underline-offset-2 hover:underline">
        Ver página pública
      </a>
      <button
        onClick={copy}
        className="rounded-lg bg-amber-300 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-amber-400"
      >
        {copied ? "Link copiado!" : "Compartilhar"}
      </button>
    </div>
  );
}
