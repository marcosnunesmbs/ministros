# Monitoramento — Time de Ministros

Usa a stack central de observabilidade da VPS (Coolify › projeto **Monitoring**: Prometheus, Loki,
Alloy e Grafana em `https://grafana.mnunes.xyz`). A configuração dessa stack vive no repositório
`jedi-study`, pasta `monitoring/` (lá também está o passo a passo para adicionar outra aplicação).

Dashboard: **Grafana › Time de Ministros › Time de Ministros** (`uid: tdm-overview`).

```
app /api/metrics ──(Bearer METRICS_TOKEN)──┐
Traefik :8082 (router do app) ─────────────┼─▶ Prometheus ──┐
Blackbox (página inicial) / cAdvisor ──────┘                ├─▶ Grafana
container do app ──logs──▶ Alloy ──▶ Loki ──────────────────┘
```

## De onde vem cada dado

| Seção do dashboard | Fonte | Métricas |
|---|---|---|
| Visão geral, Usuários, Votos | `/api/metrics` do app (job `time-de-ministros`) | `tdm_users*`, `tdm_teams*`, `tdm_votes*`, `tdm_politicians`, contadores `tdm_*_total` |
| Acessos e status HTTP | Traefik do Coolify (job `traefik`) | `traefik_router_requests_total`, `traefik_router_request_duration_seconds` (roteador `https-0-hg8dmdq4ukdhjnrhxzj60dbm`) |
| Disponibilidade | Blackbox (job `blackbox-http`) | `probe_success`, `probe_duration_seconds`, validade do certificado |
| Recursos | cAdvisor + Node.js do app | CPU/memória/rede do container, heap, event loop |
| Logs | Loki (Alloy coleta o projeto `midcast-politica`) | `{container=~"hg8dmdq4ukdhjnrhxzj60dbm.*"}` |

- Os totais (usuários, times, votos) são lidos do MongoDB a cada coleta (cache de 30 s).
- Os contadores (`tdm_signups_total`, `tdm_logins_total{result}`, `tdm_picks_total{action}`,
  `tdm_emails_total{type,result}`…) ficam em memória e **zeram a cada deploy**: use `increase()`/`rate()`.
- `/api/metrics` exige `Authorization: Bearer <METRICS_TOKEN>`; sem a variável, responde 404.

## Atualizar o dashboard

O JSON é gerado por código. Edite `grafana/dashboard.mjs` e publique:

```bash
node monitoring/grafana/dashboard.mjs   # só gera grafana/time-de-ministros.json
GF_URL=https://grafana.mnunes.xyz GF_USER=<admin> GF_PASS=<senha> \
  node monitoring/grafana/dashboard.mjs --publish
```

As credenciais de admin do Grafana são as variáveis `SERVICE_USER_GRAFANA`/`SERVICE_PASSWORD_GRAFANA`
do serviço *Grafana* (projeto *Monitoring*) no Coolify.

## Se o container ou o domínio mudar

- O nome do container é `<uuid do app>-<timestamp>`; o dashboard filtra pelo prefixo
  `hg8dmdq4ukdhjnrhxzj60dbm` (uuid do app *ministros* no Coolify). Se o app for recriado, troque o uuid
  em `grafana/dashboard.mjs` e publique de novo.
- Novo domínio: atualize o alvo do job `time-de-ministros` e do `blackbox-http` na config do
  Prometheus (projeto *Monitoring*, arquivo `prometheus-v2.yml`), e a constante `SITE` em
  `grafana/dashboard.mjs`.
- Os logs entram porque o projeto do app no Coolify é *Midcast Politica* (slug `midcast-politica`,
  listado na regra do Alloy). Se o app mudar de projeto, inclua o novo slug lá.
