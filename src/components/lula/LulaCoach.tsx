"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LULA_EVENT, type LulaReaction } from "./events";
import type { CoachAction, CoachScene } from "./scene";

const CLICK_REACTIONS: Record<CoachAction, string[]> = {
  makeL: ["Faz o L!", "É L!"],
  wave: ["Olá, companheiro!", "Tchau, companheira!"],
  coach: ["Bora montar esse time!", "Atenção, time!"],
};
const ACTIONS: CoachAction[] = ["makeL", "wave", "coach"];

// Fundo transparente, enquadrado no personagem.
const SCENE_OPTIONS = { frustumHeight: 8.6, centerY: -0.45 } as const;

interface Props {
  className?: string;
  /** Reage aos eventos "lula:react" da página (montagem do time). */
  listen?: boolean;
  /** Faz uma ação aleatória de tempos em tempos (home). */
  autoplay?: boolean;
  /** Lado em que o balão de fala se apoia no celular ("right" quando o Lula fica no canto direito). */
  bubbleSide?: "left" | "right";
}

export function LulaCoach({ className, listen, autoplay, bubbleSide = "left" }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CoachScene | null>(null);
  const lastAction = useRef<CoachAction | null>(null);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [bubble, setBubble] = useState<{ text: string; id: number } | null>(null);
  const [failed, setFailed] = useState(false);

  const say = useCallback((text?: string) => {
    if (!text) return;
    if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    setBubble({ text, id: Date.now() });
    bubbleTimer.current = setTimeout(() => setBubble(null), 2600);
  }, []);

  const react = useCallback(
    (r: LulaReaction) => {
      lastAction.current = r.action;
      sceneRef.current?.play(r.action);
      say(r.message);
    },
    [say],
  );

  const reactRandom = useCallback(() => {
    const options = ACTIONS.filter((a) => a !== lastAction.current);
    const action = options[Math.floor(Math.random() * options.length)];
    const lines = CLICK_REACTIONS[action];
    react({ action, message: lines[Math.floor(Math.random() * lines.length)] });
  }, [react]);

  // Cria a cena (Three.js carregado sob demanda) e controla pausa/resize.
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let disposed = false;
    let visible = true;
    let cleanup = () => {};

    import("./scene")
      .then(({ createCoachScene }) => {
        if (disposed) return;
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let scene: CoachScene;
        try {
          scene = createCoachScene(el, { ...SCENE_OPTIONS, calm });
        } catch (err) {
          console.warn("[lula] WebGL indisponível:", err);
          setFailed(true);
          return;
        }
        sceneRef.current = scene;
        const update = () => scene.setRunning(visible && !document.hidden);
        const io = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          update();
        });
        io.observe(el);
        const ro = new ResizeObserver(() => scene.resize());
        ro.observe(el);
        document.addEventListener("visibilitychange", update);
        update();
        cleanup = () => {
          io.disconnect();
          ro.disconnect();
          document.removeEventListener("visibilitychange", update);
          scene.dispose();
          sceneRef.current = null;
        };
      })
      .catch((err) => {
        console.warn("[lula] falha ao carregar a animação:", err);
        setFailed(true);
      });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  useEffect(() => {
    if (!listen) return;
    const onReact = (e: Event) => react((e as CustomEvent<LulaReaction>).detail);
    window.addEventListener(LULA_EVENT, onReact);
    return () => window.removeEventListener(LULA_EVENT, onReact);
  }, [listen, react]);

  // Ações espontâneas a cada 7–12 s (só com a aba visível e sem preferência por menos movimento).
  useEffect(() => {
    if (!autoplay) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = (delay: number) => {
      timer = setTimeout(() => {
        if (!document.hidden) reactRandom();
        schedule(7000 + Math.random() * 5000);
      }, delay);
    };
    schedule(2500);
    return () => clearTimeout(timer);
  }, [autoplay, reactRandom]);

  useEffect(() => () => {
    if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
  }, []);

  if (failed) return null;

  return (
    <div className={`relative ${className ?? ""}`}>
      <button
        type="button"
        onClick={reactRandom}
        aria-label="Lula técnico animado. Clique para ele reagir."
        title="Clique em mim!"
        className="group block h-full w-full cursor-pointer overflow-hidden rounded-xl outline-none focus-visible:ring-4 focus-visible:ring-amber-300"
      >
        <div ref={mountRef} className="h-full w-full" />
      </button>

      {bubble && (
        <div
          key={bubble.id}
          role="status"
          className={`lula-bubble pointer-events-none absolute bottom-[92%] z-10 max-w-[14rem] ${bubbleSide === "right" ? "right-1 text-right lg:right-auto lg:text-center" : "left-1"} rounded-2xl bg-white px-3 py-1.5 text-sm font-semibold text-emerald-900 shadow-lg ring-1 ring-stone-200 lg:left-1/2 lg:-translate-x-1/2 lg:text-center`}
        >
          {bubble.text}
        </div>
      )}

    </div>
  );
}
