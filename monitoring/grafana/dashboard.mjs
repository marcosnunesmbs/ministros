// Gera (e opcionalmente publica) o dashboard "Time de Ministros" no Grafana central (Coolify › projeto Monitoring).
//
//   node monitoring/grafana/dashboard.mjs                 # só grava time-de-ministros.json
//   GF_URL=https://grafana.mnunes.xyz GF_USER=... GF_PASS=... node monitoring/grafana/dashboard.mjs --publish
//
// Fontes: Prometheus (job "time-de-ministros" = /api/metrics do app; cAdvisor; Traefik; Blackbox)
// e Loki (logs do container). Ver monitoring/README.md.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const UID = "tdm-overview";
const FOLDER = { uid: "time-de-ministros", title: "Time de Ministros" };
const PROM = { type: "prometheus", uid: "prometheus" };
const LOKI = { type: "loki", uid: "loki" };

// Container do app no Coolify (o nome muda a cada deploy, o prefixo não).
const CONTAINER = 'name=~"hg8dmdq4ukdhjnrhxzj60dbm.*"';
const LOKI_CONTAINER = 'container=~"hg8dmdq4ukdhjnrhxzj60dbm.*"';
// Roteadores do app no Traefik (http redireciona para https).
const ROUTER = 'router=~"https-0-hg8dmdq4ukdhjnrhxzj60dbm.*"';
const JOB = 'job="time-de-ministros"';
const SITE = 'instance="https://timedeministros.midcast.com.br/"';

let nextId = 1;
let y = 0;
const panels = [];

function row(title) {
  panels.push({ type: "row", id: nextId++, title, collapsed: false, gridPos: { h: 1, w: 24, x: 0, y }, panels: [] });
  y += 1;
}

/** Coloca uma linha de painéis lado a lado (larguras somam 24). */
function line(h, items) {
  let x = 0;
  for (const p of items) {
    panels.push({ ...p.panel, id: nextId++, gridPos: { h, w: p.w, x, y } });
    x += p.w;
  }
  y += h;
}

const target = (expr, legend = "", extra = {}) => ({ refId: String.fromCharCode(64 + nextRef++), datasource: PROM, expr, legendFormat: legend, ...extra });
let nextRef = 1;
const targets = (...ts) => {
  nextRef = 1;
  return ts.map((t) => (typeof t === "string" ? target(t) : target(t[0], t[1], t[2])));
};

function stat(title, expr, { unit = "short", decimals = 0, desc, thresholds, color = "green", graph = false, instant = true } = {}) {
  return {
    type: "stat",
    title,
    description: desc,
    datasource: PROM,
    targets: targets([expr, "", instant ? { instant: true, range: false } : {}]),
    fieldConfig: {
      defaults: {
        unit,
        decimals,
        color: { mode: thresholds ? "thresholds" : "fixed", fixedColor: color },
        thresholds: thresholds ?? { mode: "absolute", steps: [{ color, value: null }] },
        noValue: "—",
      },
      overrides: [],
    },
    options: { reduceOptions: { calcs: ["lastNotNull"] }, colorMode: "value", graphMode: graph ? "area" : "none", textMode: "value", justifyMode: "center" },
  };
}

function ts(title, tlist, { unit = "short", desc, stack = false, bars = false, min, decimals } = {}) {
  return {
    type: "timeseries",
    title,
    description: desc,
    datasource: PROM,
    targets: targets(...tlist),
    fieldConfig: {
      defaults: {
        unit,
        min,
        decimals,
        custom: {
          drawStyle: bars ? "bars" : "line",
          fillOpacity: bars ? 80 : 12,
          lineWidth: 2,
          showPoints: "never",
          stacking: { mode: stack ? "normal" : "none" },
          spanNulls: true,
        },
      },
      overrides: [],
    },
    options: { legend: { displayMode: "list", placement: "bottom" }, tooltip: { mode: "multi", sort: "desc" } },
  };
}

function barGauge(title, expr, legend, { desc, unit = "short" } = {}) {
  return {
    type: "bargauge",
    title,
    description: desc,
    datasource: PROM,
    targets: targets([expr, legend, { instant: true, range: false, format: "time_series" }]),
    fieldConfig: { defaults: { unit, color: { mode: "continuous-GrYlRd" }, min: 0 }, overrides: [] },
    options: { orientation: "horizontal", displayMode: "gradient", showUnfilled: true, valueMode: "color", reduceOptions: { calcs: ["lastNotNull"] }, minVizHeight: 12, maxVizHeight: 22 },
  };
}

function pie(title, expr, legend, desc) {
  return {
    type: "piechart",
    title,
    description: desc,
    datasource: PROM,
    targets: targets([expr, legend, { instant: true, range: false }]),
    fieldConfig: { defaults: { unit: "short" }, overrides: [] },
    options: { pieType: "donut", legend: { displayMode: "table", placement: "right", values: ["value", "percent"] }, reduceOptions: { calcs: ["lastNotNull"] } },
  };
}

function logs(title, expr, desc) {
  return {
    type: "logs",
    title,
    description: desc,
    datasource: LOKI,
    targets: [{ refId: "A", datasource: LOKI, expr, queryType: "range" }],
    options: { showTime: true, wrapLogMessage: true, sortOrder: "Descending", enableLogDetails: true, dedupStrategy: "none" },
  };
}

function lokiTs(title, tlist, desc) {
  return {
    type: "timeseries",
    title,
    description: desc,
    datasource: LOKI,
    targets: tlist.map(([expr, legend], i) => ({ refId: String.fromCharCode(65 + i), datasource: LOKI, expr, legendFormat: legend, queryType: "range" })),
    fieldConfig: { defaults: { unit: "short", custom: { drawStyle: "bars", fillOpacity: 80, stacking: { mode: "normal" } } }, overrides: [] },
    options: { legend: { displayMode: "list", placement: "bottom" }, tooltip: { mode: "multi" } },
  };
}

const RED_AT = (v) => ({ mode: "absolute", steps: [{ color: "green", value: null }, { color: "red", value: v }] });

// ---------------------------------------------------------------- Visão geral
row("Visão geral");
line(4, [
  { w: 3, panel: stat("App no ar", `max(up{${JOB}})`, { desc: "Prometheus consegue ler /api/metrics", thresholds: { mode: "absolute", steps: [{ color: "red", value: null }, { color: "green", value: 1 }] } }) },
  { w: 3, panel: stat("Site respondendo", `max(probe_success{${SITE}})`, { desc: "Blackbox acessando a página inicial", thresholds: { mode: "absolute", steps: [{ color: "red", value: null }, { color: "green", value: 1 }] } }) },
  { w: 3, panel: stat("Usuários", `max(tdm_users)`, { color: "blue" }) },
  { w: 3, panel: stat("Novos (24h)", `max(tdm_users_new_24h)`, { color: "purple" }) },
  { w: 3, panel: stat("Ativos (24h)", `max(tdm_users_active_24h)`, { color: "green", desc: "Entraram nas últimas 24h" }) },
  { w: 3, panel: stat("Ativos (7 dias)", `max(tdm_users_active_7d)`, { color: "green" }) },
  { w: 3, panel: stat("Times", `max(tdm_teams)`, { color: "blue" }) },
  { w: 3, panel: stat("Votos", `max(tdm_votes)`, { color: "orange", desc: "Total de escalações em todos os times" }) },
]);
line(4, [
  { w: 4, panel: stat("Times completos", `max(tdm_teams_complete)`, { color: "green", desc: "Todos os ministérios escalados" }) },
  { w: 4, panel: stat("% de times completos", `100 * max(tdm_teams_complete) / clamp_min(max(tdm_teams), 1)`, { unit: "percent", decimals: 1, color: "green" }) },
  { w: 4, panel: stat("Votos por time (média)", `max(tdm_votes) / clamp_min(max(tdm_teams_with_picks), 1)`, { decimals: 1, color: "orange", desc: "Entre os times com ao menos uma escalação" }) },
  { w: 4, panel: stat("Figuras no catálogo", `sum(tdm_politicians)`, { color: "blue" }) },
  { w: 4, panel: stat("Sem boas-vindas", `max(tdm_users_welcome_pending)`, { thresholds: RED_AT(1), desc: "Usuários que ainda não receberam o e-mail de boas-vindas (envie pelo admin)" }) },
  { w: 4, panel: stat("Bloqueados", `max(tdm_users_blocked)`, { thresholds: RED_AT(1) }) },
]);

// ---------------------------------------------------------------- Usuários e engajamento
row("Usuários e engajamento");
line(8, [
  { w: 12, panel: ts("Crescimento", [["max(tdm_users)", "Usuários"], ["max(tdm_teams)", "Times"], ["max(tdm_teams_complete)", "Times completos"]], { min: 0 }) },
  { w: 12, panel: ts("Ativos", [["max(tdm_users_active_24h)", "Ativos 24h"], ["max(tdm_users_active_7d)", "Ativos 7 dias"], ["max(tdm_users_new_24h)", "Novos 24h"]], { min: 0 }) },
]);
line(8, [
  { w: 8, panel: ts("Cadastros por hora", [["sum(increase(tdm_signups_total[1h]))", "Cadastros"]], { bars: true, min: 0, decimals: 0, desc: "Contador em memória: zera a cada deploy" }) },
  { w: 8, panel: ts("Logins por resultado (por hora)", [["sum by (result) (increase(tdm_logins_total[1h]))", "{{result}}"]], { bars: true, stack: true, min: 0, decimals: 0, desc: "ok, invalid (senha errada), blocked, rate_limited, captcha" }) },
  { w: 8, panel: ts("E-mails por hora", [["sum by (type, result) (increase(tdm_emails_total[1h]))", "{{type}} · {{result}}"], ["sum(increase(tdm_password_reset_requests_total[1h]))", "pedidos de nova senha"]], { bars: true, min: 0, decimals: 0 }) },
]);

// ---------------------------------------------------------------- Votos
row("Votos e ministérios");
line(8, [
  { w: 12, panel: ts("Votos ao longo do tempo", [["max(tdm_votes)", "Votos (total)"]], { min: 0 }) },
  { w: 12, panel: ts("Escalações por hora", [["sum by (action) (increase(tdm_picks_total[1h]))", "{{action}}"], ["sum(increase(tdm_politician_suggestions_total[1h]))", "figuras sugeridas"]], { bars: true, min: 0, decimals: 0, desc: "set = escalou alguém, clear = limpou o ministério" }) },
]);
line(14, [
  { w: 16, panel: barGauge("Votos por ministério", "sort_desc(max by (ministry_name) (tdm_votes_by_ministry))", "{{ministry_name}}", { desc: "Quantos times escalaram alguém em cada ministério" }) },
  { w: 8, panel: pie("Figuras por origem", "sum by (source) (tdm_politicians)", "{{source}}", "seed = carga inicial, admin, user = sugerida pela comunidade, parliament = dados abertos") },
]);

// ---------------------------------------------------------------- Acessos e status (Traefik)
row("Acessos e status HTTP (Traefik)");
line(4, [
  { w: 6, panel: stat("Requisições (24h)", `sum(increase(traefik_router_requests_total{${ROUTER}}[24h]))`, { color: "blue", desc: "Todas as respostas do Traefik para o domínio do app" }) },
  { w: 6, panel: stat("Req/s agora", `sum(rate(traefik_router_requests_total{${ROUTER}}[5m]))`, { decimals: 2, unit: "reqps", color: "blue", instant: true }) },
  { w: 6, panel: stat("Erros 5xx (24h)", `sum(increase(traefik_router_requests_total{${ROUTER},code=~"5.."}[24h])) or vector(0)`, { thresholds: RED_AT(1) }) },
  { w: 6, panel: stat("Latência p95 (5 min)", `histogram_quantile(0.95, sum by (le) (rate(traefik_router_request_duration_seconds_bucket{${ROUTER}}[5m])))`, { unit: "s", decimals: 2, thresholds: { mode: "absolute", steps: [{ color: "green", value: null }, { color: "orange", value: 1 }, { color: "red", value: 3 }] } }) },
]);
line(8, [
  { w: 12, panel: ts("Requisições por status code", [[`sum by (code) (rate(traefik_router_requests_total{${ROUTER}}[5m]))`, "{{code}}"]], { unit: "reqps", stack: true, min: 0 }) },
  { w: 12, panel: ts("Latência (p50 / p95 / p99)", [
    [`histogram_quantile(0.5, sum by (le) (rate(traefik_router_request_duration_seconds_bucket{${ROUTER}}[5m])))`, "p50"],
    [`histogram_quantile(0.95, sum by (le) (rate(traefik_router_request_duration_seconds_bucket{${ROUTER}}[5m])))`, "p95"],
    [`histogram_quantile(0.99, sum by (le) (rate(traefik_router_request_duration_seconds_bucket{${ROUTER}}[5m])))`, "p99"],
  ], { unit: "s", min: 0 }) },
]);
line(8, [
  { w: 12, panel: ts("Requisições por método", [[`sum by (method) (rate(traefik_router_requests_total{${ROUTER}}[5m]))`, "{{method}}"]], { unit: "reqps", stack: true, min: 0, desc: "POST = server actions (salvar escalação, login…)" }) },
  { w: 12, panel: ts("Disponibilidade e tempo de resposta (Blackbox)", [[`probe_duration_seconds{${SITE}}`, "tempo da página inicial"], [`(probe_ssl_earliest_cert_expiry{${SITE}} - time()) / 86400`, "dias até o certificado vencer"]], { desc: "Checagem externa a cada 15s" }) },
]);

// ---------------------------------------------------------------- Recursos
row("Recursos (container e Node.js)");
line(8, [
  { w: 8, panel: ts("Memória do container", [[`sum(container_memory_working_set_bytes{${CONTAINER}})`, "working set"], [`max(process_resident_memory_bytes{${JOB}})`, "RSS do Node"]], { unit: "bytes", min: 0 }) },
  { w: 8, panel: ts("CPU do container", [[`sum(rate(container_cpu_usage_seconds_total{${CONTAINER}}[5m]))`, "CPU (núcleos)"]], { unit: "short", decimals: 2, min: 0 }) },
  { w: 8, panel: ts("Heap do Node", [[`max(nodejs_heap_size_used_bytes{${JOB}})`, "usado"], [`max(nodejs_heap_size_total_bytes{${JOB}})`, "total"]], { unit: "bytes", min: 0 }) },
]);
line(8, [
  { w: 8, panel: ts("Event loop lag (p99)", [[`max(nodejs_eventloop_lag_p99_seconds{${JOB}})`, "p99"]], { unit: "s", min: 0, desc: "Acima de ~100 ms o app começa a ficar lento" }) },
  { w: 8, panel: ts("Rede do container", [[`sum(rate(container_network_receive_bytes_total{${CONTAINER}}[5m]))`, "recebido"], [`sum(rate(container_network_transmit_bytes_total{${CONTAINER}}[5m]))`, "enviado"]], { unit: "Bps", min: 0 }) },
  { w: 8, panel: stat("No ar desde", `max(process_start_time_seconds{${JOB}}) * 1000`, { unit: "dateTimeFromNow", color: "text", desc: "Último deploy/reinício do processo" }) },
]);

// ---------------------------------------------------------------- Logs
row("Logs (Loki)");
line(8, [
  { w: 24, panel: lokiTs("Volume de logs", [[`sum by (stream) (count_over_time({${LOKI_CONTAINER}} [$__interval]))`, "{{stream}}"], [`sum(count_over_time({${LOKI_CONTAINER}} |~ "(?i)(error|erro|falha|exception)" [$__interval]))`, "erros"]], "Linhas por intervalo; erros = linhas com error/erro/falha/exception") },
]);
line(12, [
  { w: 12, panel: logs("Erros e avisos", `{${LOKI_CONTAINER}} |~ "(?i)(error|erro|falha|exception|warn)"`, "Inclui [email], [metrics], [forgot-password]…") },
  { w: 12, panel: logs("Todos os logs", `{${LOKI_CONTAINER}}`) },
]);

const dashboard = {
  uid: UID,
  title: "Time de Ministros",
  description: "Usuários, votos, acessos, status HTTP, recursos e logs do Time de Ministros (timedeministros.midcast.com.br).",
  tags: ["time-de-ministros", "midcast"],
  timezone: "browser",
  schemaVersion: 39,
  refresh: "1m",
  time: { from: "now-24h", to: "now" },
  editable: true,
  graphTooltip: 1,
  links: [{ title: "Abrir o site", type: "link", url: "https://timedeministros.midcast.com.br", targetBlank: true, icon: "external link" }],
  templating: { list: [] },
  panels,
};

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "time-de-ministros.json");
writeFileSync(out, JSON.stringify(dashboard, null, 2) + "\n");
console.log(`Gerado ${out} (${panels.length} painéis)`);

if (process.argv.includes("--publish")) {
  const url = process.env.GF_URL?.replace(/\/$/, "");
  const auth = process.env.GF_AUTH_B64 ?? (process.env.GF_USER ? Buffer.from(`${process.env.GF_USER}:${process.env.GF_PASS}`).toString("base64") : "");
  if (!url || !auth) throw new Error("Defina GF_URL e GF_USER/GF_PASS (ou GF_AUTH_B64) para publicar.");
  const H = { Authorization: `Basic ${auth}`, "Content-Type": "application/json", Accept: "application/json" };

  const f = await fetch(`${url}/api/folders/${FOLDER.uid}`, { headers: H });
  if (f.status === 404) {
    const c = await fetch(`${url}/api/folders`, { method: "POST", headers: H, body: JSON.stringify(FOLDER) });
    if (!c.ok) throw new Error(`Falha ao criar a pasta: ${c.status} ${await c.text()}`);
    console.log(`Pasta "${FOLDER.title}" criada.`);
  }
  const r = await fetch(`${url}/api/dashboards/db`, {
    method: "POST",
    headers: H,
    body: JSON.stringify({ dashboard, folderUid: FOLDER.uid, overwrite: true, message: "Atualizado por monitoring/grafana/dashboard.mjs" }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Falha ao publicar: ${r.status} ${JSON.stringify(body)}`);
  console.log(`Publicado: ${url}${body.url}`);
}
