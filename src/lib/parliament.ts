import "server-only";
import { findParty } from "@/data/parties";
import { UFS } from "@/data/ufs";
import { cleanDisplayName, normalizeName } from "@/lib/normalize";

/**
 * Deputados federais (Câmara) e senadores (Senado) em exercício, vindos dos dados abertos.
 * As duas listas são pequenas (513 + 81), então baixamos tudo de uma vez, guardamos em memória
 * por algumas horas e filtramos aqui: isso evita depender das regras de busca de cada API
 * (a da Câmara exige 3+ letras e só acha trechos contínuos do nome).
 *
 * - Câmara: https://dadosabertos.camara.leg.br/api/v2/deputados (JSON)
 * - Senado: https://legis.senado.leg.br/dadosabertos/senador/lista/atual (XML por padrão; JSON com Accept)
 */

export type Chamber = "camara" | "senado";

export interface Parliamentarian {
  /** "camara:<id>" ou "senado:<codigo>" */
  ref: string;
  chamber: Chamber;
  name: string;
  normalizedName: string;
  /** Nome completo (Senado), usado só para a busca. */
  searchName: string;
  party?: string;
  uf?: string;
  photoUrl?: string;
  office: string;
}

const CAMARA_URL = "https://dadosabertos.camara.leg.br/api/v2/deputados?itens=600&ordem=ASC&ordenarPor=nome";
const SENADO_URL = "https://legis.senado.leg.br/dadosabertos/senador/lista/atual";
const TTL_MS = 6 * 3600 * 1000;
const RETRY_AFTER_FAIL_MS = 2 * 60 * 1000;
const TIMEOUT_MS = 8000;

interface ChamberCache {
  items: Parliamentarian[];
  fetchedAt: number;
  failedAt?: number;
  inflight?: Promise<void>;
}

const g = globalThis as unknown as { __parliament?: Record<Chamber, ChamberCache> };
const cache = (g.__parliament ??= {
  camara: { items: [], fetchedAt: 0 },
  senado: { items: [], fetchedAt: 0 },
});

const UF_SET = new Set(UFS);

function https(url: unknown): string | undefined {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url) || url.length > 500) return undefined;
  return url.replace(/^http:\/\//i, "https://");
}

function party(sigla: unknown): string | undefined {
  return typeof sigla === "string" ? findParty(sigla)?.sigla : undefined;
}

function uf(value: unknown): string | undefined {
  return typeof value === "string" && UF_SET.has(value) ? value : undefined;
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${url} respondeu ${res.status}`);
  return res.json();
}

async function fetchCamara(): Promise<Parliamentarian[]> {
  const body = (await getJson(CAMARA_URL)) as { dados?: Record<string, unknown>[] };
  return (body.dados ?? []).flatMap((d) => {
    if (typeof d.nome !== "string" || d.id == null) return [];
    const name = cleanDisplayName(d.nome);
    return [
      {
        ref: `camara:${d.id}`,
        chamber: "camara" as const,
        name,
        normalizedName: normalizeName(name),
        searchName: normalizeName(name),
        party: party(d.siglaPartido),
        uf: uf(d.siglaUf),
        photoUrl: https(d.urlFoto),
        office: "Deputado(a) federal",
      },
    ];
  });
}

async function fetchSenado(): Promise<Parliamentarian[]> {
  const body = (await getJson(SENADO_URL)) as {
    ListaParlamentarEmExercicio?: { Parlamentares?: { Parlamentar?: unknown } };
  };
  const raw = body.ListaParlamentarEmExercicio?.Parlamentares?.Parlamentar;
  const list = (Array.isArray(raw) ? raw : raw ? [raw] : []) as { IdentificacaoParlamentar?: Record<string, unknown> }[];
  return list.flatMap(({ IdentificacaoParlamentar: p }) => {
    if (!p || typeof p.NomeParlamentar !== "string" || p.CodigoParlamentar == null) return [];
    const name = cleanDisplayName(p.NomeParlamentar);
    const full = typeof p.NomeCompletoParlamentar === "string" ? p.NomeCompletoParlamentar : "";
    const female = typeof p.FormaTratamento === "string" && /senadora/i.test(p.FormaTratamento);
    return [
      {
        ref: `senado:${p.CodigoParlamentar}`,
        chamber: "senado" as const,
        name,
        normalizedName: normalizeName(name),
        searchName: normalizeName(`${name} ${full}`),
        party: party(p.SiglaPartidoParlamentar),
        uf: uf(p.UfParlamentar),
        photoUrl: https(p.UrlFotoParlamentar),
        office: female ? "Senadora" : "Senador",
      },
    ];
  });
}

const FETCHERS: Record<Chamber, () => Promise<Parliamentarian[]>> = { camara: fetchCamara, senado: fetchSenado };

/** Garante a lista de uma casa em cache. Em caso de falha, mantém a lista anterior (se houver). */
async function ensure(chamber: Chamber): Promise<void> {
  const c = cache[chamber];
  const now = Date.now();
  const fresh = c.items.length > 0 && now - c.fetchedAt < TTL_MS;
  const coolingDown = c.failedAt && now - c.failedAt < RETRY_AFTER_FAIL_MS;
  if (fresh || coolingDown) return;
  c.inflight ??= FETCHERS[chamber]()
    .then((items) => {
      if (items.length > 0) {
        c.items = items;
        c.fetchedAt = Date.now();
        c.failedAt = undefined;
      }
    })
    .catch((err) => {
      c.failedAt = Date.now();
      console.error(`[dados abertos] falha ao carregar ${chamber}:`, err instanceof Error ? err.message : err);
    })
    .finally(() => {
      c.inflight = undefined;
    });
  await c.inflight;
}

export interface DirectoryResult {
  items: Parliamentarian[];
  /** Casas que não responderam (e sem dados em cache). */
  unavailable: Chamber[];
}

/** Busca por nome (cada palavra casa com o início de uma palavra do nome), UF e/ou partido (sigla do TSE). */
export async function searchParliament(
  query: string,
  ufFilter?: string,
  limit = 30,
  partyFilter?: string,
): Promise<DirectoryResult> {
  await Promise.all([ensure("camara"), ensure("senado")]);
  const tokens = normalizeName(query).split(" ").filter(Boolean);
  const unavailable = (["camara", "senado"] as const).filter((c) => cache[c].items.length === 0);

  const items = [...cache.senado.items, ...cache.camara.items]
    .filter((p) => !ufFilter || p.uf === ufFilter)
    .filter((p) => !partyFilter || p.party === partyFilter)
    .filter((p) => {
      if (tokens.length === 0) return true;
      const words = p.searchName.split(" ");
      return tokens.every((t) => words.some((w) => w.startsWith(t)));
    })
    .sort((a, b) => a.normalizedName.localeCompare(b.normalizedName))
    .slice(0, limit);

  return { items, unavailable };
}

/** Acha um parlamentar pela referência (para importar sem confiar em dados vindos do navegador). */
export async function getParliamentarian(ref: string): Promise<Parliamentarian | null> {
  const chamber = ref.split(":")[0];
  if (chamber !== "camara" && chamber !== "senado") return null;
  await ensure(chamber);
  return cache[chamber].items.find((p) => p.ref === ref) ?? null;
}
