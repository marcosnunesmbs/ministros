# Time de Ministros

Webapp para montar o seu time ministerial do governo Lula: cada pessoa cria uma conta (e-mail + senha) e escala uma figura política para cada um dos 39 ministérios (Justiça e Segurança Pública são pastas separadas). O time ganha um link público, e o ranking mostra quem foi mais escalado.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind v4 · MongoDB (driver oficial) · bcrypt + JWT em cookie httpOnly · zod

## Rodando localmente

```bash
docker compose up -d                 # MongoDB local na porta 27017
cp .env.example .env                 # e troque AUTH_SECRET
npm install
npm run seed                         # catálogo inicial de figuras políticas + índices
npm run dev                          # http://localhost:3000
```

## Configuração (env)

| Variável      | Descrição |
|---------------|-----------|
| `MONGODB_URI` | URI de conexão: Mongo local, Atlas ou qualquer serviço compatível com o protocolo Mongo |
| `MONGODB_DB`  | Nome do banco (padrão `timeministros`) |
| `AUTH_SECRET` | Segredo de 32+ caracteres para assinar a sessão |
| `ADMIN_EMAILS` | E-mails (separados por vírgula) com acesso ao painel `/admin`. A pessoa precisa criar a conta normalmente com esse e-mail |
| `METRICS_TOKEN` | Token para o Prometheus/Alloy ler `/api/metrics` (cabeçalho `Authorization: Bearer <token>`). Opcional: sem ele o endpoint não existe |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Captcha da Cloudflare no login, cadastro e "esqueci minha senha". Sem chaves: desligado em dev, bloqueia em produção |
| `APP_URL` | Endereço público do app: link do e-mail de redefinição de senha e URLs absolutas de SEO (canonical, Open Graph, sitemap). **Obrigatório em produção**; em dev, se vazio, usa o endereço acessado |
| `RESEND_API_KEY` | Chave do [Resend](https://resend.com/api-keys) para enviar o e-mail de redefinição. Sem ela, em dev o link aparece no terminal |
| `EMAIL_FROM` | Remetente (padrão `Time de Ministros <onboarding@resend.dev>`, que só entrega para o dono da conta Resend; em produção use um domínio verificado) |

## Scripts

- `npm run seed`: faz upsert do catálogo de `src/data/politicians.seed.json` (pode rodar de novo sem problema). Usa o `.env` se existir; em produção (Coolify, Docker) usa as variáveis de ambiente do container
- `npm run parties:normalize`: corrige partidos já gravados para a sigla oficial do TSE (ex.: "União" → "UNIÃO") e lista os que estão fora da lista
- `npm run test:smoke`: teste da camada de dados contra o Mongo do `.env` (cria e remove os próprios dados)
- `npm run lint` / `npm run typecheck` / `npm run build`

## Estrutura

- `src/data/ministries.ts`: lista dos ministérios (em código, versionada)
- `src/data/parties.ts`: partidos registrados no TSE ([fonte](https://www.tse.jus.br/partidos/partidos-registrados-no-tse), 30 partidos em 04/12/2026). Atualize quando houver registro, fusão ou troca de sigla
- `src/data/politicians.seed.json`: catálogo inicial; partidos e UFs podem mudar, revise de tempos em tempos
- `src/repositories/`: todo acesso ao MongoDB (users, politicians, teams + agregação do ranking)
- `src/app/actions/`: server actions (auth, escalação, sugestão de nomes)
- `src/middleware.ts`: protege `/montar`, `/conta` e `/admin`

## Busca de figuras (montar time)

No topo de `/montar` há o painel **Procurar figuras políticas**: busca por nome, legenda e/ou UF (os filtros se combinam e funcionam sem nome) no catálogo e entre os **deputados federais** ([Câmara](https://dadosabertos.camara.leg.br/swagger/api.html)) e **senadores** ([Senado](https://legis.senado.leg.br/dadosabertos/api-docs/swagger-ui/index.html)) em exercício. Escolhida a figura, a pessoa indica o ministério vago e ela é escalada; quem vem dos dados abertos é cadastrado no catálogo (origem "sugerido") com nome, partido (validado na lista do TSE), UF, foto, cargo e referência (`externalRef`, ex.: `camara:204534`).

- `src/lib/parliament.ts`: baixa as duas listas inteiras (513 + 81) e guarda em cache por 6 h, em memória e na coleção `parliament_cache` do MongoDB (sobrevive a reinícios/deploys e vale para todas as instâncias). Se uma API cair, usa a última lista salva, mesmo vencida; sem nenhuma lista, o painel avisa.
- **Admin → Figuras políticas → "Atualizar agora"**: baixa as listas na hora e atualiza o catálogo (`src/repositories/parliamentSync.ts`): partido, UF, cargo e foto oficial de quem tem `externalRef`; liga pelo nome exato quem ainda não tinha referência; remove o cargo de quem saiu do exercício. Nome e fotos colocadas à mão não são alterados. Os dados para cadastrar são buscados de novo no servidor pela referência (o navegador não manda nome/foto).
- O campo de busca de cada card ("Escalar alguém" / "Trocar") também consulta Câmara e Senado a partir de 2 letras; "+ Adicionar" (cadastro manual) fica como última opção.
- Não precisa de chave nem variável de ambiente.

## Privacidade e LGPD

- Páginas `/termos` e `/privacidade` (links no rodapé). Contato do controlador: `PRIVACY_CONTACT_EMAIL` (opcional; sem ele, aponta para o site do desenvolvedor).
- Cadastro exige marcar o aceite; grava `termsAcceptedAt` e `termsVersion` no usuário. A versão vigente fica em `src/lib/legal.ts` (`TERMS_VERSION`): ao mudar os textos de forma relevante, troque a data e todos voltam a ver a pendência.
- Contas sem o aceite da versão vigente veem uma bolinha vermelha em "Minha conta" e um aviso para aceitar.
- Minha conta → **Exportar meus dados**: `GET /conta/exportar` baixa um JSON com conta, time, figuras sugeridas e pedidos de nova senha (sem hash de senha).
- Minha conta → **Excluir conta**: pede a senha e a palavra EXCLUIR; apaga conta, time e pedidos de senha e remove a autoria das figuras sugeridas.

## Painel admin (`/admin`)

Disponível para os e-mails listados em `ADMIN_EMAILS`; para os demais, todas as rotas do admin respondem 404. Tem três abas:

- **Painel** (`/admin`): usuários (total, novos em 7 dias, ativos em 7 dias), times iniciados e completos, média de ministérios por time, cadastros por dia (30 dias, fuso de Brasília), progresso dos times por faixa, figuras mais escaladas, ministérios mais e menos preenchidos, catálogo por origem e cadastros recentes.
- **Usuários** (`/admin/usuarios`): busca por e-mail ou nome, filtros (ativos, sem time, bloqueados), tamanho do time com link para a página pública e, para cada conta:
  - **Enviar link de senha**: manda o e-mail de redefinição (sem Resend em dev, o link sai no terminal);
  - **Encerrar sessões**: desconecta a pessoa de todos os aparelhos;
  - **Bloquear / Desbloquear**: bloqueada, a conta perde a sessão na hora, não entra nem pede nova senha;
  - **Excluir**: apaga a conta, o time e os links de senha (nomes sugeridos continuam no catálogo).
  Contas de admin e a sua própria não podem ser alteradas por aqui.
- **Figuras políticas** (`/admin/figuras`): cadastrar (nome obrigatório; partido, UF e URL da foto opcionais, com prévia), buscar, filtrar por origem, editar e excluir (a pessoa também sai dos times em que estava).

## Lula técnico (animação)

Boneco 2D em Three.js (`src/components/lula/`), adaptado do protótipo "Lula Técnico de Futebol 2D", sempre com o agasalho vermelho e fundo transparente.

- **Home:** ocupa 1/4 da linha do título e faz uma ação aleatória a cada 7–12 s.
- **Montar time e ranking:** sempre na parte de baixo da tela, de pé sobre o campo (no desktop, na coluna lateral; no celular, no canto inferior esquerdo), com fundo transparente.
- **Ações:** fazer o L (com confete), dar tchau e orientar o time (prancheta e apito). Clicar nele dispara uma ação com balão de fala.
- **Reações na montagem:** escalar alguém, sugerir um nome novo, limpar uma posição e completar o time disparam reações (`lulaReact` em `events.ts`).
- O Three.js é carregado sob demanda, a animação pausa fora da tela ou com a aba oculta, e respeita "reduzir movimento" do sistema.

## Conta e senha

- **Esqueci minha senha** (`/esqueci-senha`, link na tela de login): envia pelo Resend um link de uso único, válido por 60 minutos. A resposta é sempre a mesma, exista ou não a conta, e o envio acontece depois da resposta, para não revelar quais e-mails estão cadastrados. No banco fica só o hash do token (coleção `password_resets`, com TTL).
- **Minha conta** (`/conta`, link com o nome no topo): preencher ou mudar o nome e trocar a senha (pede a senha atual).
- Trocar ou redefinir a senha encerra a sessão nos outros aparelhos.

## Logo e SEO

O logo (monograma "TM" com estrela) fica em `src/lib/brand.ts`, junto com as cores, o nome e a descrição do site. Ícones e imagens são gerados a partir dele pelo próprio Next:

| Arquivo | Gera |
|---|---|
| `src/app/icon.tsx` | `/icon/32`, `/icon/192`, `/icon/512` (favicon PNG e ícones do app) |
| `src/app/apple-icon.tsx` | ícone da tela inicial do iPhone (180×180) |
| `src/app/favicon.ico/route.ts` | `/favicon.ico` (16, 32 e 48 px) |
| `src/app/icons/[name]/route.tsx` | ícones "maskable" do Android (192 e 512) |
| `src/app/logo.svg/route.ts` | `/logo.svg` |
| `src/app/manifest.ts` | `/manifest.webmanifest` (instalar como app) |
| `src/app/opengraph-image.tsx` | imagem de compartilhamento padrão (1200×630) |
| `src/app/ranking/opengraph-image.tsx` | imagem do ranking, com os líderes atuais |
| `src/app/time/[shareId]/opengraph-image.tsx` | imagem do time compartilhado, com as escolhas da pessoa |
| `src/app/robots.ts` / `src/app/sitemap.ts` | `/robots.txt` e `/sitemap.xml` |

Cada página define título, descrição, canonical, Open Graph e card do X/Twitter com `pageMetadata` (`src/lib/seo.ts`). Páginas privadas (`/montar`, `/conta`, `/admin`, senha) ficam fora dos buscadores; times compartilhados têm prévia no WhatsApp/redes, mas também não são indexados. A home tem dados estruturados (JSON-LD `WebSite`).

## Regras

- O partido só pode ser escolhido da lista do TSE (no admin e na sugestão de usuários). O servidor também valida e grava sempre a sigla oficial.

- Uma pessoa só pode ocupar um ministério por time.
- Quem não encontra um nome na busca pode cadastrar uma opção nova (nome, partido, UF e foto opcionais), que é escalada na hora.
- Nomes sugeridos pelos usuários entram no catálogo de todos com a marca "sugerido". Nomes iguais, ignorando acento e maiúsculas, são deduplicados.
