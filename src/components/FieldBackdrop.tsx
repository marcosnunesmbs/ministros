// Campo de futebol em perspectiva lateral, fixo no rodapé da tela, atrás de todo o conteúdo.
// Decorativo: cores suaves e topo esmaecido para não competir com o texto.
export function FieldBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-[38vh] min-h-56"
      style={{
        maskImage: "linear-gradient(to bottom, transparent 0%, black 45%)",
        WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 45%)",
      }}
    >
      <svg viewBox="0 0 1600 400" preserveAspectRatio="xMidYMax slice" className="h-full w-full">
        {/* Gramado */}
        <path d="M200 70L1400 70L2000 400L-400 400Z" style={{ fill: "var(--field-grass)" }} />
        <g style={{ fill: "var(--field-stripe)" }}>
          <path d="M200 70L300 70L-200 400L-400 400Z" />
          <path d="M400 70L500 70L200 400L0 400Z" />
          <path d="M600 70L700 70L600 400L400 400Z" />
          <path d="M800 70L900 70L1000 400L800 400Z" />
          <path d="M1000 70L1100 70L1400 400L1200 400Z" />
          <path d="M1200 70L1300 70L1800 400L1600 400Z" />
        </g>
        {/* Linhas do campo */}
        <g fill="none" style={{ stroke: "var(--field-line)" }} strokeOpacity="0.85" strokeWidth="4" strokeLinejoin="round">
          {/* Linha lateral do fundo e linhas de fundo */}
          <path d="M200 70L1400 70" />
          <path d="M200 70L-400 400" />
          <path d="M1400 70L2000 400" />
          {/* Meio de campo */}
          <path d="M800 70L800 400" />
          <ellipse cx="800" cy="215" rx="210" ry="62" />
          <ellipse cx="800" cy="215" rx="7" ry="3" style={{ fill: "var(--field-line)" }} />
          {/* Grandes áreas */}
          <path d="M73 140L315 140L85 330L-273 330" />
          <path d="M1527 140L1285 140L1515 330L1873 330" />
        </g>
      </svg>
    </div>
  );
}
