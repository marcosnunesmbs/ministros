// Partidos políticos registrados no TSE.
// Fonte: https://www.tse.jus.br/partidos/partidos-registrados-no-tse (consultado em 04/12/2026, 30 partidos).
// Atualize esta lista quando houver registro, fusão ou mudança de sigla.
import { normalizeName } from "@/lib/normalize";

export interface Party {
  sigla: string;
  nome: string;
  numero: number;
}

export const PARTIES: Party[] = [
  { sigla: "MDB", nome: "Movimento Democrático Brasileiro", numero: 15 },
  { sigla: "PDT", nome: "Partido Democrático Trabalhista", numero: 12 },
  { sigla: "PT", nome: "Partido dos Trabalhadores", numero: 13 },
  { sigla: "PCdoB", nome: "Partido Comunista do Brasil", numero: 65 },
  { sigla: "PSB", nome: "Partido Socialista Brasileiro", numero: 40 },
  { sigla: "PSDB", nome: "Partido da Social Democracia Brasileira", numero: 45 },
  { sigla: "AGIR", nome: "Agir", numero: 36 },
  { sigla: "MOBILIZA", nome: "Mobilização Nacional", numero: 33 },
  { sigla: "CIDADANIA", nome: "Cidadania", numero: 23 },
  { sigla: "PV", nome: "Partido Verde", numero: 43 },
  { sigla: "AVANTE", nome: "Avante", numero: 70 },
  { sigla: "PP", nome: "Progressistas", numero: 11 },
  { sigla: "PSTU", nome: "Partido Socialista dos Trabalhadores Unificado", numero: 16 },
  { sigla: "PCB", nome: "Partido Comunista Brasileiro", numero: 21 },
  { sigla: "PRTB", nome: "Partido Renovador Trabalhista Brasileiro", numero: 28 },
  { sigla: "DC", nome: "Democracia Cristã", numero: 27 },
  { sigla: "PCO", nome: "Partido da Causa Operária", numero: 29 },
  { sigla: "PODE", nome: "Podemos", numero: 20 },
  { sigla: "REPUBLICANOS", nome: "Republicanos", numero: 10 },
  { sigla: "PSOL", nome: "Partido Socialismo e Liberdade", numero: 50 },
  { sigla: "PL", nome: "Partido Liberal", numero: 22 },
  { sigla: "PSD", nome: "Partido Social Democrático", numero: 55 },
  { sigla: "SOLIDARIEDADE", nome: "Solidariedade", numero: 77 },
  { sigla: "NOVO", nome: "Partido Novo", numero: 30 },
  { sigla: "REDE", nome: "Rede Sustentabilidade", numero: 18 },
  { sigla: "DEMOCRATA", nome: "Democrata", numero: 35 },
  { sigla: "UP", nome: "Unidade Popular", numero: 80 },
  { sigla: "UNIÃO", nome: "União Brasil", numero: 44 },
  { sigla: "PRD", nome: "Partido Renovação Democrática", numero: 25 },
  { sigla: "MISSÃO", nome: "Partido Missão", numero: 14 },
];

/** Partidos em ordem alfabética de sigla, para os selects. */
export const PARTIES_SORTED: Party[] = [...PARTIES].sort((a, b) => a.sigla.localeCompare(b.sigla, "pt-BR"));

const BY_KEY = new Map<string, Party>();
for (const p of PARTIES) {
  BY_KEY.set(normalizeName(p.sigla), p);
  BY_KEY.set(normalizeName(p.nome), p);
}

/**
 * Encontra o partido pela sigla ou nome, ignorando acentos e maiúsculas
 * ("União", "uniao", "União Brasil" → UNIÃO). Retorna undefined se não estiver na lista.
 */
export function findParty(value: string | undefined | null): Party | undefined {
  if (!value) return undefined;
  return BY_KEY.get(normalizeName(value));
}

export function partyLabel(p: Party): string {
  return `${p.sigla} — ${p.nome} (${p.numero})`;
}
