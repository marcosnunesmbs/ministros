/** Remove acentos, colapsa espaços e coloca em minúsculas — usado para busca e deduplicação. */
export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Limpa espaços extras preservando capitalização e acentos. */
export function cleanDisplayName(name: string): string {
  return name.replace(/\s+/g, " ").trim();
}

export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
