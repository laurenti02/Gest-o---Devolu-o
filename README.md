# Gestão de Devoluções, Refaturamento e Planner

> Sistema único para solicitar, aprovar e acompanhar devoluções por setor, com SLA, leitura de NF e planner comercial.

![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white) ![Drizzle](https://img.shields.io/badge/Drizzle_ORM-C5F74F?logo=drizzle&logoColor=black) ![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white) ![Power BI](https://img.shields.io/badge/Power_BI-F2C811?logo=powerbi&logoColor=black)

**Acesse:** https://gest-o-devolu-o.vercel.app

App único (Next.js) reunindo três áreas que antes eram separadas:

- **Solicitação de Devolução** — formulário público, aprovações (Diretoria/Gerente/ADM),
  conferência por setor (Validação NFD, Transportes, Recebimento, Financeiro), com SLA e histórico.
- **Refaturamento** — mesmo banco, fluxo próprio: ADM aprova → Logística → Fiscal → Financeiro.
- **Planner Administrativo Comercial** — login próprio por gestor (conta separada dos perfis acima),
  cada um com seu espaço: metas, agenda, funil de vendas, carteira de clientes, tarefas, financeiro.

Tudo roda num banco **Postgres** só, e o app publica tudo junto no **Vercel**.

## O que tem aqui
- `app/` — páginas e rotas de API do Next.js (App Router)
  - `app/login`, `app/aprovacoes`, `app/setor`, `app/relatorio`, `app/admin` — Devolução
  - `app/refaturamento/*` — Refaturamento
  - `app/planner` — serve o Planner (HTML próprio em `public/planner-app.html`, com API em `app/api/planner/*`)
  - `app/api/*` — rotas de API de cada área
- `lib/db/schema.ts` — estrutura das tabelas (Drizzle ORM, Postgres)
- `lib/db/index.ts` — conexão com o banco (lê `DATABASE_URL`)
- `lib/db/init-pg.sql` — cria as tabelas automaticamente se não existirem
- `lib/db/seed.ts` — cria as tabelas (via `init-pg.sql`) e os usuários padrão da Devolução/Refaturamento
- `lib/perfis.ts`, `lib/fluxo.ts`, `lib/refaturamento-fluxo.ts` — regras de cada perfil/fluxo
- `public/planner-app.html` — a interface do Planner (tela única, JS puro, conectada em `/api/planner/*`)

## Como publicar no Vercel

1. Em [vercel.com](https://vercel.com), **Add New → Project**, selecione o repositório
   `Gest-o---Devolu-o` e importe.
2. Adicione um banco Postgres ao projeto (aba **Storage** do próprio Vercel, ou qualquer
   Postgres gerenciado) — isso cria a variável `DATABASE_URL` automaticamente (ou adicione
   manualmente, se usar outro provedor).
   - **Importante:** precisa ser uma connection string padrão (`postgresql://usuario:senha@host:porta/banco`),
     não uma URL "Accelerate" (`prisma+postgres://...`) — essas não funcionam com este app.
3. Em **Environment Variables**, adicione também:
   - `AUTH_SECRET` → qualquer texto longo e aleatório
   - `BLOB_READ_WRITE_TOKEN` → necessário para anexos (crie um Blob Store na aba Storage do Vercel)
4. Clique em **Deploy**.
5. Depois do primeiro deploy, crie as tabelas e os usuários padrão da Devolução/Refaturamento
   rodando, uma única vez, a partir do seu computador (com `DATABASE_URL` apontando pro mesmo banco):
   ```
   npm install
   DATABASE_URL="a mesma URL configurada no Vercel" npm run db:seed
   ```
   Isso cria as contas de cada setor com a senha padrão `nautika@2026` (trocar depois).
   As contas do Planner são criadas pelos próprios gestores, direto na tela de login
   (botão "Criar meu planner").

## Rodando localmente para testar (opcional)
```
npm install
cp .env.local.example .env.local   # edite DATABASE_URL e AUTH_SECRET
npm run db:seed                    # cria as tabelas + usuários padrão
npm run dev
```
Depois acesse `http://localhost:3000`.

## Observações de segurança
- Senhas armazenadas com hash (bcrypt), nunca em texto puro.
- Sessão por cookie httpOnly (JWT via `jose`).
- A senha padrão dos usuários da Devolução/Refaturamento (`nautika@2026`) deve ser trocada
  por cada um após o primeiro acesso.

---

## Autoria

Desenvolvido por **Daiane Caroline Laurenti**, estudante de Análise e Desenvolvimento de Sistemas.

[Portfólio](https://portfolio-daiane-wheat.vercel.app) · [GitHub](https://github.com/laurenti02) · laurentidaianec@gmail.com
