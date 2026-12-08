import "server-only";
import { Counter, Gauge, Registry, collectDefaultMetrics } from "prom-client";
import { getDb } from "@/lib/db";
import { MINISTRIES } from "@/data/ministries";

// Métricas no formato Prometheus, expostas em /api/metrics (protegido por METRICS_TOKEN).
// Contadores de eventos (cadastros, logins, votos…) vivem em memória e zeram a cada deploy:
// no Grafana, use rate()/increase(). Os totais (usuários, times, votos) vêm do MongoDB a cada coleta.

const APP_LABEL = "time-de-ministros";
const SNAPSHOT_TTL_MS = 30_000;
const DAY = 24 * 3600 * 1000;

interface BusinessSnapshot {
  users: { total: number; blocked: number; new24h: number; active24h: number; active7d: number; welcomePending: number };
  teams: { total: number; complete: number; withPicks: number; picks: number };
  picksByMinistry: Map<string, number>;
  politiciansBySource: Map<string, number>;
}

interface MetricsState {
  registry: Registry;
  counters: {
    signups: Counter;
    logins: Counter<"result">;
    picks: Counter<"action">;
    suggestions: Counter;
    passwordResets: Counter;
    emails: Counter<"type" | "result">;
  };
  snapshot?: { at: number; data: Promise<BusinessSnapshot> };
}

async function loadSnapshot(): Promise<BusinessSnapshot> {
  const db = await getDb();
  const users = db.collection("users");
  const teams = db.collection("teams");
  const now = Date.now();
  const since = (ms: number) => new Date(now - ms);

  const [total, blocked, new24h, active24h, active7d, welcomePending, teamAgg, perMinistry, bySource] = await Promise.all([
    users.countDocuments({}),
    users.countDocuments({ blockedAt: { $exists: true } }),
    users.countDocuments({ createdAt: { $gte: since(DAY) } }),
    users.countDocuments({ lastLoginAt: { $gte: since(DAY) } }),
    users.countDocuments({ lastLoginAt: { $gte: since(7 * DAY) } }),
    users.countDocuments({ welcomeEmailSentAt: { $exists: false } }),
    teams
      .aggregate<{ total: number; complete: number; withPicks: number; picks: number }>([
        { $project: { n: { $size: { $objectToArray: { $ifNull: ["$picks", {}] } } } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            picks: { $sum: "$n" },
            withPicks: { $sum: { $cond: [{ $gt: ["$n", 0] }, 1, 0] } },
            complete: { $sum: { $cond: [{ $gte: ["$n", MINISTRIES.length] }, 1, 0] } },
          },
        },
      ])
      .toArray(),
    teams
      .aggregate<{ _id: string; count: number }>([
        { $project: { p: { $objectToArray: { $ifNull: ["$picks", {}] } } } },
        { $unwind: "$p" },
        { $group: { _id: "$p.k", count: { $sum: 1 } } },
      ])
      .toArray(),
    db
      .collection("politicians")
      .aggregate<{ _id: string | null; count: number }>([{ $group: { _id: "$source", count: { $sum: 1 } } }])
      .toArray(),
  ]);

  const t = teamAgg[0];
  return {
    users: { total, blocked, new24h, active24h, active7d, welcomePending },
    teams: { total: t?.total ?? 0, complete: t?.complete ?? 0, withPicks: t?.withPicks ?? 0, picks: t?.picks ?? 0 },
    picksByMinistry: new Map(perMinistry.map((r) => [r._id, r.count])),
    politiciansBySource: new Map(bySource.map((r) => [r._id ?? "desconhecida", r.count])),
  };
}

function createState(): MetricsState {
  const registry = new Registry();
  registry.setDefaultLabels({ app: APP_LABEL });
  // Memória, CPU, heap, event loop, GC… do processo Node.
  collectDefaultMetrics({ register: registry });

  const state: MetricsState = {
    registry,
    counters: {
      signups: new Counter({ name: "tdm_signups_total", help: "Contas criadas", registers: [registry] }),
      logins: new Counter({
        name: "tdm_logins_total",
        help: "Tentativas de login por resultado (ok, invalid, blocked, rate_limited, captcha)",
        labelNames: ["result"],
        registers: [registry],
      }),
      picks: new Counter({
        name: "tdm_picks_total",
        help: "Escalações salvas (set = escalou alguém, clear = limpou o ministério)",
        labelNames: ["action"],
        registers: [registry],
      }),
      suggestions: new Counter({
        name: "tdm_politician_suggestions_total",
        help: "Figuras sugeridas pela comunidade ou importadas dos dados abertos ao escalar",
        registers: [registry],
      }),
      passwordResets: new Counter({
        name: "tdm_password_reset_requests_total",
        help: "Pedidos de \"esqueci minha senha\" aceitos",
        registers: [registry],
      }),
      emails: new Counter({
        name: "tdm_emails_total",
        help: "E-mails transacionais por tipo e resultado",
        labelNames: ["type", "result"],
        registers: [registry],
      }),
    },
  };

  /** Uma consulta ao banco a cada 30s, compartilhada por todos os gauges da mesma coleta. */
  const snapshot = () => {
    if (!state.snapshot || Date.now() - state.snapshot.at > SNAPSHOT_TTL_MS) {
      const data = loadSnapshot();
      data.catch(() => {
        state.snapshot = undefined;
      });
      state.snapshot = { at: Date.now(), data };
    }
    return state.snapshot.data;
  };

  const gauge = (name: string, help: string, read: (s: BusinessSnapshot) => number) =>
    new Gauge({
      name,
      help,
      registers: [registry],
      async collect() {
        this.set(read(await snapshot()));
      },
    });

  gauge("tdm_users", "Usuários cadastrados", (s) => s.users.total);
  gauge("tdm_users_blocked", "Usuários bloqueados", (s) => s.users.blocked);
  gauge("tdm_users_new_24h", "Contas criadas nas últimas 24h", (s) => s.users.new24h);
  gauge("tdm_users_active_24h", "Usuários que entraram nas últimas 24h", (s) => s.users.active24h);
  gauge("tdm_users_active_7d", "Usuários que entraram nos últimos 7 dias", (s) => s.users.active7d);
  gauge("tdm_users_welcome_pending", "Usuários sem e-mail de boas-vindas", (s) => s.users.welcomePending);
  gauge("tdm_teams", "Times criados", (s) => s.teams.total);
  gauge("tdm_teams_with_picks", "Times com pelo menos uma escalação", (s) => s.teams.withPicks);
  gauge("tdm_teams_complete", "Times com todos os ministérios escalados", (s) => s.teams.complete);
  gauge("tdm_votes", "Total de escalações (votos) em todos os times", (s) => s.teams.picks);
  gauge("tdm_ministries", "Quantidade de ministérios no jogo", () => MINISTRIES.length);

  new Gauge({
    name: "tdm_votes_by_ministry",
    help: "Escalações (votos) por ministério",
    labelNames: ["ministry", "ministry_name"],
    registers: [registry],
    async collect() {
      const s = await snapshot();
      this.reset();
      for (const m of MINISTRIES) this.set({ ministry: m.slug, ministry_name: m.name }, s.picksByMinistry.get(m.slug) ?? 0);
    },
  });

  new Gauge({
    name: "tdm_politicians",
    help: "Figuras no catálogo por origem (admin, user, parliament…)",
    labelNames: ["source"],
    registers: [registry],
    async collect() {
      const s = await snapshot();
      this.reset();
      for (const [source, n] of s.politiciansBySource) this.set({ source }, n);
    },
  });

  return state;
}

// Um único registro por processo (sobrevive ao hot reload em desenvolvimento).
const g = globalThis as unknown as { __tdmMetrics?: MetricsState };
function state(): MetricsState {
  g.__tdmMetrics ??= createState();
  return g.__tdmMetrics;
}

export const metricsRegistry = () => state().registry;

/** Registra eventos sem nunca derrubar a ação que os chamou. */
function safe(fn: () => void) {
  try {
    fn();
  } catch (err) {
    console.error("[metrics]", err);
  }
}

export const track = {
  signup: () => safe(() => state().counters.signups.inc()),
  login: (result: "ok" | "invalid" | "blocked" | "rate_limited" | "captcha") =>
    safe(() => state().counters.logins.inc({ result })),
  pick: (action: "set" | "clear") => safe(() => state().counters.picks.inc({ action })),
  suggestion: () => safe(() => state().counters.suggestions.inc()),
  passwordReset: () => safe(() => state().counters.passwordResets.inc()),
  email: (type: "welcome" | "password_reset" | "terms_update", ok: boolean) =>
    safe(() => state().counters.emails.inc({ type, result: ok ? "sent" : "failed" })),
};
