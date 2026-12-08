/**
 * Versões dos Termos de uso e da Política de privacidade, da mais antiga para a vigente (a última).
 *
 * Ao mudar o texto de forma relevante, acrescente uma versão no fim com a data e o resumo do que
 * mudou. Quem aceitou uma versão anterior volta a ver a pendência em "Minha conta", aparece como
 * "termos desatualizados" no admin e pode receber o e-mail de aviso, que mostra o resumo.
 */
export interface TermsVersion {
  /** Identificador gravado no usuário (data ISO da publicação). */
  version: string;
  /** Data por extenso, exibida nas páginas e no e-mail. */
  label: string;
  /** O que mudou em relação à versão anterior, em frases curtas. */
  changes: string[];
}

export const TERMS_HISTORY: readonly TermsVersion[] = [
  {
    version: "2026-12-05",
    label: "5 de dezembro de 2026",
    changes: ["Primeira versão dos Termos de uso e da Política de privacidade."],
  },
  {
    version: "2026-12-08",
    label: "8 de dezembro de 2026",
    changes: [
      "Passamos a medir a audiência do site com o Umami, instalado no nosso próprio servidor: contamos visitas, páginas vistas e de onde as pessoas chegam, de forma anônima e agregada.",
      "Essa estatística não usa cookies, não guarda seu IP e não é ligada à sua conta.",
    ],
  },
];

export const CURRENT_TERMS = TERMS_HISTORY[TERMS_HISTORY.length - 1];
export const TERMS_VERSION = CURRENT_TERMS.version;
/** Data por extenso da versão vigente (exibida nas páginas). */
export const TERMS_UPDATED_LABEL = CURRENT_TERMS.label;

export function hasAcceptedCurrentTerms(user: { termsVersion?: string }): boolean {
  return user.termsVersion === TERMS_VERSION;
}

/**
 * Versões publicadas depois da que a pessoa aceitou (a vigente inclusa). Sem aceite registrado ou
 * com uma versão desconhecida, devolve só a vigente.
 */
export function termsChangesSince(acceptedVersion: string | undefined): TermsVersion[] {
  const i = TERMS_HISTORY.findIndex((v) => v.version === acceptedVersion);
  return i === -1 ? [CURRENT_TERMS] : TERMS_HISTORY.slice(i + 1);
}

/** Por onde o aceite foi registrado (guardado no histórico do usuário). */
export type TermsAcceptanceVia = "cadastro" | "conta" | "email";
