import type { CoachAction } from "./scene";

// Canal simples para qualquer parte da página pedir uma reação ao boneco.
export const LULA_EVENT = "lula:react";

export interface LulaReaction {
  action: CoachAction;
  message?: string;
}

export function lulaReact(reaction: LulaReaction) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<LulaReaction>(LULA_EVENT, { detail: reaction }));
}

const pickOne = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** Reações usadas na montagem do time. */
export const reactions = {
  picked: (): LulaReaction => ({ action: "makeL", message: pickOne(["Escalado!", "Mais um no time!", "Faz o L!", "Tá formando o time!"]) }),
  suggested: (): LulaReaction => ({ action: "wave", message: "Nome novo no catálogo!" }),
  cleared: (): LulaReaction => ({ action: "coach", message: "Vamos repensar essa posição…" }),
  complete: (): LulaReaction => ({ action: "makeL", message: "Time completo, companheiro!" }),
};
