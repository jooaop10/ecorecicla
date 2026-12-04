# EcoRecicla — Guia de Deploy e Runbook Operacional

> **Escopo:** Procedimentos operacionais, configuração de ambiente, provisionamento de banco de dados (**Neon Free**), deploy (**Vercel Hobby**), gestão de operadores, rotina de backup e *troubleshooting* do **EcoRecicla** (custo **R$ 0,00**, `ADR-0003`).

---

## 1. Topologia de Produção e Custos (`ADR-0003`)

| Componente | Provedor / Plano | Custo | Papel no Sistema |
|---|---|---|---|
| Aplicação Web + APIs (Next.js App Router, Node.js) | **Vercel Hobby** | R$ 0,00 | SSR, páginas públicas/admin, Route Handlers e HTTPS automático |
| Banco de Dados PostgreSQL | **Neon Free** | R$ 0,00 | 4 tabelas relacionais (`operadores`, `sessoes`, `equipamentos`, `historico_movimentacoes`) + histórico de migrations |
| Código-fonte e gatilho de deploy | **GitHub** (repositório aberto — licença MIT) | R$ 0,00 | Versionamento e deploy contínuo na Vercel |

> **Comportamento de *Scale to zero* (Neon Free):** após ~5 minutos sem consultas ativas, o *compute* do Neon entra automaticamente em modo **Idle** (zero consumo de horas de computação) e acorda automaticamente (~1–2 s) na próxima requisição. Não é necessário desligar nem reativar o banco manualmente.

---

## 2. Pré-requisitos

- **Node.js 22+ (LTS)** e **npm** (exigido por `globalThis.WebSocket` nativo do driver `@neondatabase/serverless` e `process.loadEnvFile`).
- **Conta no Neon** ([console.neon.tech](https://console.neon.tech)) — plano Free, sem cartão obrigatório.
- **Conta na Vercel** ([vercel.com](https://vercel.com)) — plano Hobby, conectada ao GitHub.
- **PostgreSQL client (`pg_dump` / `psql`)** opcional na máquina administrativa para backups lógicos periódicos.

---

## 3. Variáveis de Ambiente

Definidas em [`src/infrastructure/config/env.ts`](../../src/infrastructure/config/env.ts) e [`src/infrastructure/config/partner.ts`](../../src/infrastructure/config/partner.ts) (modelo em [`.env.example`](../../.env.example)):

| Variável | Obrigatória | Padrão | Exemplo Seguro | Uso e Observações |
|---|---|---|---|---|
| `DATABASE_URL` | **Sim** | — | `postgresql://usuario:senha@<endpoint-pooler>.<regiao-aws>.aws.neon.tech/<nome_banco>?sslmode=require` | String **Pooled** do Neon (`-pooler` no host). Usada em runtime pela aplicação (`src/infrastructure/db/client.ts`). |
| `DATABASE_URL_DIRECT` | **Sim** *(local: migrations/CLI/backup)* | Fallback para `DATABASE_URL` | `postgresql://usuario:senha@<endpoint>.<regiao-aws>.aws.neon.tech/<nome_banco>?sslmode=require` | String **Direct** do Neon (sem `-pooler`). Usada **localmente** pelo `drizzle-kit migrate`, `scripts/create-operator.ts` e `pg_dump`. **Não** é necessário cadastrá-la na Vercel. |
| `APP_URL` | Recomendada em produção | `http://localhost:3000` | `https://<seu-app>.vercel.app` | Origem pública autorizada na validação anti-CSRF (`verifyMutationOrigin` em `src/infrastructure/security/session.ts`). |
| `PARTNER_ORG_NAME` | Não | `Projeto Mãos de Ajudar` | `Projeto Mãos de Ajudar` | Nome exibido da organização social parceira (`RN-14`). |
| `PARTNER_ORG_DESCRIPTION` | Não | Texto institucional padrão | Descrição curta (5 a 500 caracteres) | Descrição institucional da parceira exibida na página inicial. |
| `PARTNER_ORG_CONTACT` | Recomendada em produção | Texto padrão | `WhatsApp, e-mail ou site oficial da organização` | Canal público oficial da organização parceira exibido para contato da comunidade. |

> **Regras de segurança para variáveis:**
> - Localmente, mantenha as strings com senha em `.env.local` (ignorado pelo `.gitignore`) e nunca versione arquivos `.env*` (exceto `.env.example`).
> - Na Vercel, informe os valores **sem aspas** ao redor da string.

---

## 4. Provisionamento do Banco no Neon Free

1. No [Neon Console](https://console.neon.tech), crie um projeto (ex.: `<nome-do-projeto>`, PostgreSQL mais recente, provedor **AWS**).
2. **Região recomendada:** escolha a região AWS geograficamente mais próxima da região configurada na Vercel para minimizar a latência entre a aplicação e o banco.
3. Crie ou utilize o banco de dados desejado (`<nome_banco>`).
4. Em **Connect**, copie as duas strings de conexão do banco escolhido:
   - Com **Connection pooling ativado** → `DATABASE_URL`
   - Com **Connection pooling desativado** → `DATABASE_URL_DIRECT`

---

## 5. Migrations SQL (Drizzle Kit)

O arquivo [`drizzle.config.ts`](../../drizzle.config.ts) carrega automaticamente `.env.local` (com precedência) e `.env` via `process.loadEnvFile`, usando `DATABASE_URL_DIRECT` com fallback para `DATABASE_URL`.

### Aplicar migrations pendentes

```bash
npm run db:migrate
```

### Verificar tabelas criadas

No **Neon Console → Tables** (ou via SQL), confirme a presença das 4 tabelas da aplicação no schema `public` e da tabela de controle no schema `drizzle`:
- `public.operadores`
- `public.sessoes`
- `public.equipamentos`
- `public.historico_movimentacoes`
- `drizzle.__drizzle_migrations`

### Gerar novas migrations (em evoluções futuras)

```bash
npm run db:generate
```

> **Regra de segurança operacional:** sempre revise o SQL gerado em `drizzle/` antes de aplicar em produção. Prefira migrations aditivas (compatíveis com versões anteriores da aplicação) para permitir rollback instantâneo na Vercel sem quebra de schema.

---

## 6. Gestão de Operadores Administrativos (CLI — `RF-11`)

Não existe rota pública de cadastro de administradores (`ADR-0004`). Toda conta individual do **Projeto Mãos de Ajudar** é provisionada via [`scripts/create-operator.ts`](../../scripts/create-operator.ts), que lê `.env.local` / `.env` automaticamente.

### Criar um novo operador individual

```bash
npm run operator:create -- --name "Nome Completo" --email "operador@example.org"
```

- A senha é solicitada de forma oculta no terminal (evitando vazamento no histórico do shell).
- Requisitos de senha: **10 a 128 caracteres** (`src/infrastructure/security/password.ts`, hash `scrypt` salgado).
- Para uso em produção, provisione uma conta individual por pessoa para manter rastreabilidade real em `historico_movimentacoes`.

### Redefinir senha, desbloquear conta e revogar sessões

Se um operador esquecer a senha ou tiver a conta bloqueada temporariamente:

```bash
npm run operator:create -- --name "Nome Completo" --email "operador@example.org" --update-password
```

Em uma única transação SQL, o comando:
1. Atualiza o hash de senha (`scrypt`).
2. Reativa a conta (`ativo = true`), zera `tentativas_falhas` e limpa `bloqueado_ate`.
3. **Revoga todas as sessões ativas** desse operador na tabela `sessoes`.

### Desativar um operador que saiu da equipe (sem perder auditoria)

Nunca execute `DELETE` em `operadores` com histórico registrado (`RN-11`). Execute no **Neon SQL Editor** dentro de uma transação:

```sql
BEGIN;

UPDATE operadores
SET ativo = FALSE, atualizado_em = NOW()
WHERE email = 'ex-operador@example.org';

DELETE FROM sessoes
WHERE operador_id = (
  SELECT id FROM operadores WHERE email = 'ex-operador@example.org'
);

COMMIT;
```

---

## 7. Deploy em Produção na Vercel Hobby

### 7.1 Quality gates obrigatórios antes de publicar

Execute localmente na raiz do repositório e confirme **zero erros**:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

### 7.2 Publicação inicial na Vercel Hobby

1. Garanta que o repositório esteja publicado no **GitHub** (verificando antes via `git status --ignored` que `.env` e `.env.local` **não** foram versionados).
2. Acesse [vercel.com/new](https://vercel.com/new) e importe o repositório `ecorecicla`.
3. Confirme as configurações detectadas:
   - **Framework Preset:** `Next.js`
   - **Build Command:** `npm run build`
   - **Output Directory:** padrão (`.next`)
4. Em **Environment Variables** (escopo *Production* — e *Preview*, se desejar), cadastre **sem aspas**:
   - `DATABASE_URL` *(string **pooled** do Neon — mantenha `DATABASE_URL_DIRECT` apenas na máquina administrativa para `db:migrate`, `operator:create` e `pg_dump`)*
   - `APP_URL` *(URL pública HTTPS atribuída pela Vercel, ex.: `https://<seu-app>.vercel.app`)*
   - `PARTNER_ORG_NAME`
   - `PARTNER_ORG_DESCRIPTION`
   - `PARTNER_ORG_CONTACT` *(com o contato oficial confirmado da organização parceira)*
5. Clique em **Deploy**.
6. Após o primeiro deploy, se a URL final atribuída pela Vercel diferir da configurada em `APP_URL`, atualize `APP_URL` em **Settings → Environment Variables** e execute um **Redeploy**.

### 7.3 Rollback em caso de incidente

1. No painel do projeto na Vercel, abra **Deployments**.
2. Localize o último deploy saudável anterior e clique no menu `...` → **Promote to Production** (ou **Instant Rollback**).
3. Caso o incidente envolva uma migration nova, avalie o impacto no banco antes de reverter — nunca execute `DROP TABLE` ou `TRUNCATE` em produção; utilize restauração a partir do backup (Seção 8) ou *branching/restore* do Neon se necessário.

---

## 8. Rotina de Backup e Restauração

### Backup lógico periódico (`pg_dump`)

Execute mensalmente (ou antes de qualquer migration estrutural) usando a conexão **Direct** (`DATABASE_URL_DIRECT`). Armazene o arquivo em local seguro **fora do repositório Git** (os padrões `*.dump` também estão bloqueados no `.gitignore`):

**PowerShell (Windows):**
```powershell
$data = Get-Date -Format "yyyy-MM-dd_HHmm"
pg_dump "$env:DATABASE_URL_DIRECT" --format=custom --no-owner --no-acl --file="backup_ecorecicla_$data.dump"
```

**Bash (Linux/macOS):**
```bash
pg_dump "$DATABASE_URL_DIRECT" --format=custom --no-owner --no-acl --file="backup_ecorecicla_$(date +%F_%H%M).dump"
```

### Restauração controlada (`pg_restore`)

Teste sempre primeiro em um **branch temporário** do Neon antes de restaurar sobre produção:

```bash
pg_restore --clean --if-exists --no-owner --no-acl --dbname="$DATABASE_URL_DIRECT" backup_ecorecicla_YYYY-MM-DD_HHMM.dump
```

> **Proteção adicional do Neon:** o Neon mantém histórico recente (*Instant Restore* / *Point-in-time recovery*, sujeito à janela do plano Free) permitindo criar um branch a partir de um timestamp anterior em caso de erro operacional.

---

## 9. Checklist de *Smoke Test* Pós-Deploy (HTTPS)

Execute logo após publicar na Vercel Hobby e confirme cada verificação:

- [ ] **HTTPS e Cabeçalhos de Segurança (`next.config.ts`):**
  - Verificar em DevTools (aba *Network*) nas respostas de `/` e `/admin/login`:
    - `X-Content-Type-Options: nosniff`
    - `X-Frame-Options: DENY`
    - `Referrer-Policy: strict-origin-when-cross-origin`
    - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
    - `Strict-Transport-Security` e `Content-Security-Policy`
    - Ausência de `X-Powered-By`
    - `Cache-Control: no-store` em `/consultar`, `/admin/*` e nas rotas `/api/*` sensíveis.
- [ ] **Página Inicial (`/`, `CA-01`):** exibe identidade aberta **EcoRecicla / ECOENG**, parceria **Projeto Mãos de Ajudar**, texto educativo (ODS 4, 12 e 17) e contato oficial correto.
- [ ] **Cadastro Público (`/doar`, `CA-02`, `CA-03`):**
  - Validação bloqueia campos obrigatórios ausentes ou sem telefone nem e-mail.
  - Cadastro válido gera código de protocolo não sequencial (`ECO-2026-XXXXXXXX`) com botão de cópia.
  - Submissão duplicada idêntica em menos de 5 minutos é bloqueada com feedback amigável.
- [ ] **Consulta Pública (`/consultar`, `CA-04`):**
  - Retorna status atual e linha do tempo pública.
  - **Auditoria LGPD:** inspecionar o JSON de `GET /api/protocolos/<codigo>` no DevTools e confirmar ausência total de `doador_*` e `observacao_interna`.
- [ ] **Autenticação e Proteção (`/admin/login`, `CA-05`):**
  - Acesso sem login a `/admin` redireciona para `/admin/login` e `GET /api/admin/equipamentos` retorna `401`.
  - Login válido define cookie `ecorecicla_session` com atributos `HttpOnly`, `Secure` e `SameSite=Lax`.
- [ ] **Fluxo Administrativo e Máquina de Estados (`/admin`, `CA-06`..`CA-10`):**
  - Contadores por status, filtros e paginação funcionam.
  - Detalhe exibe dados do doador e histórico imutável.
  - Transição `AGUARDANDO_AVALIACAO` → `RECEBIDO` grava data de recebimento e registra movimentação; destinação final (`ENCAMINHADO_DOACAO` ou `ENCAMINHADO_RECICLAGEM`) exige resumo obrigatório e trava alterações futuras (estado terminal).
  - Nota pública aparece em `/consultar`; nota interna **não** aparece em `/consultar`.
  - Cadastro presencial (`/admin/equipamentos/novo`) cria equipamento iniciando direto em `RECEBIDO`.
  - Logout invalida a sessão no banco e bloqueia novo acesso imediato.
- [ ] **Responsividade mobile (`CA-11`):** testar em viewport mobile (`375px`) sem quebra de layout ou rolagem horizontal indesejada.

---

## 10. Troubleshooting

| Sintoma | Causa Provável | Resolução |
|---|---|---|
| `Variável DATABASE_URL não configurada` | `.env.local` ausente localmente ou variável não cadastrada na Vercel | Preencha `DATABASE_URL` em `.env.local` (local) ou em **Settings → Environment Variables** na Vercel e faça redeploy. |
| Primeira requisição lenta (~1–2 s) após tempo sem uso | *Scale to zero* do Neon Free acordando o *compute* | Comportamento normal do plano Free (`ADR-0003`). Requisições subsequentes respondem normalmente. |
| `403` em `POST`/`PATCH` no painel admin ou login (`Origem da requisição não autorizada`) | Requisição sem cabeçalhos `Origin`/`Referer`, origem externa ou `Sec-Fetch-Site` `cross-site`/`same-site` (além de `APP_URL`, o servidor também valida o host encaminhado via `x-forwarded-host`/`request.url`) | Confirme que a requisição parte da própria aplicação HTTPS, que `APP_URL` na Vercel aponta para a URL pública `https://...` e faça redeploy se alterou variáveis. |
| Conta de operador temporariamente bloqueada no login (`429 ACCOUNT_LOCKED`) | Sucessivas tentativas de autenticação com credenciais inválidas (proteção persistida em `operadores.bloqueado_ate`) | Aguardar o tempo indicado no cabeçalho `Retry-After` (15 min) ou redefinir o acesso rodando `npm run operator:create -- --name "..." --email "..." --update-password`. |
| `429` no login, cadastro de doação ou consulta de protocolo | Rate limit por IP em memória (*best-effort* por instância serverless em `src/infrastructure/security/rate-limit.ts`) ou lockout de conta persistido no PostgreSQL | Aguardar o tempo indicado no cabeçalho `Retry-After` e tentar novamente. *(Nota: na Vercel serverless, o rate limit por IP é local à instância, enquanto o lockout de login e a anti-duplicidade de 5 min são persistidos no PostgreSQL.)* |
| Login retorna `200`, mas `/admin` volta para `/admin/login` | Ambiente `NODE_ENV=production` acessado via `http://` (sem HTTPS), impedindo o navegador de enviar o cookie `Secure` | Em produção, acesse sempre via **HTTPS** (`https://...`). Localmente, use `npm run dev` (`NODE_ENV=development`). |
| `npm run db:migrate` falha com erro de conexão | `DATABASE_URL_DIRECT` vazia, inválida ou com `psql ` copiado junto da string | Verifique `.env.local`: a URL deve começar diretamente com `postgresql://` e terminar com `?sslmode=require`. |
