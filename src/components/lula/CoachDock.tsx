"use client";

import { LulaCoach } from "./LulaCoach";

/**
 * Lula técnico que acompanha a rolagem, sempre na parte de baixo da tela (de pé sobre o campo):
 * no desktop, preso ao rodapé da coluna lateral (sticky bottom); no celular, no canto inferior direito.
 * Uma única instância (um só contexto WebGL); a posição muda só por CSS.
 */
export function CoachDock() {
  return (
    <aside aria-label="Técnico do time" className="lg:flex lg:w-52 lg:shrink-0 lg:flex-col lg:justify-end">
      <div className="fixed bottom-2 right-2 z-30 lg:sticky lg:bottom-2 lg:right-auto">
        <LulaCoach listen bubbleSide="right" className="h-44 w-32 lg:h-80 lg:w-52" />
      </div>
    </aside>
  );
}
