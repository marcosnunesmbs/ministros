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

## Scripts

- `npm run seed`: faz upsert do catálogo de `src/data/politicians.seed.json` (pode rodar de novo sem problema)
- `npm run parties:normalize`: corrige partidos já gravados para a sigla oficial do TSE (ex.: "União" → "UNIÃO") e lista os que estão fora da lista
- `npm run test:smoke`: teste da camada de dados contra o Mongo do `.env` (cria e remove os próprios dados)
- `npm run lint` / `npm run typecheck` / `npm run build`

## Estrutura

- `src/data/ministries.ts`: lista dos ministérios (em código, versionada)
- `src/data/parties.ts`: partidos registrados no TSE ([fonte](https://www.tse.jus.br/partidos/partidos-registrados-no-tse), 30 partidos em 04/12/2026). Atualize quando houver registro, fusão ou troca de sigla
- `src/data/politicians.seed.json`: catálogo inicial; partidos e UFs podem mudar, revise de tempos em tempos
- `src/repositories/`: todo acesso ao MongoDB (users, politicians, teams + agregação do ranking)
- `src/app/actions/`: server actions (auth, escalação, sugestão de nomes)
- `src/middleware.ts`: protege `/montar`

## Painel admin (`/admin`)

Disponível para os e-mails listados em `ADMIN_EMAILS`; para os demais, a rota responde 404. O admin pode:
- cadastrar figuras políticas (nome obrigatório; partido, UF e URL da foto opcionais), com prévia da foto;
- buscar e filtrar por origem (catálogo inicial, admin, sugeridas por usuários);
- editar qualquer registro, inclusive os sugeridos, e excluir (a pessoa também sai dos times em que estava).

## Regras

- O partido só pode ser escolhido da lista do TSE (no admin e na sugestão de usuários). O servidor também valida e grava sempre a sigla oficial.

- Uma pessoa só pode ocupar um ministério por time.
- Quem não encontra um nome na busca pode cadastrar uma opção nova (nome, partido, UF e foto opcionais), que é escalada na hora.
- Nomes sugeridos pelos usuários entram no catálogo de todos com a marca "sugerido". Nomes iguais, ignorando acento e maiúsculas, são deduplicados.
