/**
 * Versão vigente dos Termos de uso e da Política de privacidade.
 * Ao mudar o texto de forma relevante, troque a data: quem aceitou uma versão anterior
 * volta a ver o aviso de pendência em "Minha conta".
 */
export const TERMS_VERSION = "2026-12-05";

/** Data por extenso da versão vigente (exibida nas páginas). */
export const TERMS_UPDATED_LABEL = "5 de dezembro de 2026";

export function hasAcceptedCurrentTerms(user: { termsVersion?: string }): boolean {
  return user.termsVersion === TERMS_VERSION;
}
