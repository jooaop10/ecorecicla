# EcoRecicla

Sistema web aberto de extensão universitária desenvolvido no curso de Engenharia de Computação, vinculado ao projeto **ECOENG**, para conectar cidadãos com equipamentos eletrônicos sem utilização ao **Projeto Mãos de Ajudar** — organização social parceira responsável por avaliar, receber fisicamente, reaproveitar, encaminhar para doação ou realizar a destinação ambientalmente adequada desses equipamentos.

> **Posicionamento institucional:** O EcoRecicla é uma ferramenta aberta e sem vínculo proprietário vinculada ao ECOENG, operando em parceria com o Projeto Mãos de Ajudar e alinhada à **ODS 12** (Consumo e Produção Responsáveis), com apoio às **ODS 4** (Educação de Qualidade) e **ODS 17** (Parcerias e Meios de Implementação).

---

## Funcionalidades

### Para a Comunidade (acesso público, sem login)
- **Página inicial educativa e institucional:** apresentação do EcoRecicla/ECOENG, orientações sobre descarte responsável de lixo eletrônico (ODS 4, 12 e 17) e informações da organização parceira.
- **Cadastro de intenção de doação (`/doar`):** formulário simplificado com coleta mínima de dados pessoais em conformidade com a LGPD (nome, telefone/WhatsApp ou e-mail e bairro/região — sem coleta de CPF, RG ou endereço completo), logística combinada caso a caso e proteção contra envios duplicados acidentais.
- **Consulta por protocolo (`/consultar`):** emissão de código único não sequencial (ex.: `ECO-2026-XXXXXXXX`) para acompanhamento do status e da linha do tempo pública do equipamento sem expor dados pessoais do doador nem anotações internas da equipe.

### Para a Organização Social Parceira (área administrativa protegida)
- **Autenticação individual (`/admin/login`):** contas individuais de operadores provisionadas exclusivamente via linha de comando (sem rota pública de cadastro administrativo), com sessões server-side e proteção contra força bruta.
- **Painel de triagem e destinação (`/admin`):** indicadores operacionais por etapa do ciclo, barra proporcional, listagem paginada com filtros por status, categoria e busca textual, além de visualização detalhada com histórico cronológico imutável.
- **Fluxo controlado com confirmação física obrigatória:** nenhum equipamento avança para aprovação, doação ou reciclagem sem confirmação prévia de recebimento físico (`RECEBIDO`); destinações finais e cancelamentos exigem resumo/motivo obrigatório e são imutáveis.
- **Registro presencial (`/admin/equipamentos/novo`):** cadastro direto pela equipe para equipamentos entregues fisicamente na sede sem solicitação prévia on-line (incluindo entregas anônimas).

### Evoluções Futuras Planejadas
- Upload de fotografias no cadastro de doação.
- Notificações automáticas por WhatsApp ou e-mail, mapa de pontos de coleta, múltiplos perfis de acesso e relatórios gerenciais avançados.

---

## Arquitetura e Stack

- **Arquitetura:** Monólito web unificado organizado em 4 camadas (`src/domain/` puro, `src/application/`, `src/infrastructure/`, `src/app/` e `src/components/`).
- **Tecnologias:** **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Zod**, **Drizzle ORM / Drizzle Kit** e **Vitest**.
- **Infraestrutura:** **PostgreSQL (Neon)** + **Vercel** (HTTPS automático e operação com custo zero).
- **Segurança e Privacidade:** Hashing de senhas com `node:crypto` (`scrypt` + `timingSafeEqual`), sessões opacas armazenadas por hash SHA-256 em banco com cookies `HttpOnly`, `Secure` (em produção) e `SameSite=Lax`, validação de origem anti-CSRF em mutações, cabeçalhos HTTP de segurança (`CSP`, `HSTS`, `X-Frame-Options`, `no-store`) e projeção estrita de DTO público na consulta por protocolo.

---

## Configuração e Execução Local

### Pré-requisitos
- **Node.js 22+ (LTS)** e **npm**.
- **Git** para versionamento.
- Banco de dados **PostgreSQL** (local ou gerenciado, como Neon).

### Variáveis de Ambiente

Copie [`.env.example`](.env.example) para `.env.local` e preencha os valores do seu ambiente (nunca versione arquivos `.env` ou `.env.local`):

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | Sim | String de conexão *pooled* PostgreSQL usada pela aplicação em runtime |
| `DATABASE_URL_DIRECT` | Sim *(migrations/backup)* | String de conexão direta PostgreSQL para migrations Drizzle e `pg_dump` |
| `APP_URL` | Recomendada em produção | URL pública da aplicação usada na validação de origem/CSRF (padrão: `http://localhost:3000`) |
| `PARTNER_ORG_NAME` | Não | Nome exibido da organização parceira (padrão: `Projeto Mãos de Ajudar`) |
| `PARTNER_ORG_DESCRIPTION` | Não | Descrição institucional curta exibida na página inicial |
| `PARTNER_ORG_CONTACT` | Recomendada em produção | Canal público oficial de contato da organização parceira |

### Comandos

```bash
# 1. Instalar dependências
npm install

# 2. Executar suíte de testes (unitários, integração e componentes)
npm test

# 3. Validar tipagem estática, lint e build de produção
npm run typecheck
npm run lint
npm run build

# 4. Aplicar migrations no PostgreSQL e criar um operador administrativo
#    (os comandos carregam .env.local com precedência sobre .env automaticamente)
npm run db:migrate
npm run operator:create -- --name "Nome do Operador" --email "operador@example.org"

# 5. Iniciar o servidor local de desenvolvimento
npm run dev
```

> O utilitário `operator:create` solicita a senha de forma oculta no terminal e suporta `--update-password` para redefinir a senha, desbloquear a conta e revogar sessões ativas.

---

## Estrutura do Repositório

```text
ecorecicla/
├── .github/workflows/ci.yml          # Pipeline CI (typecheck, lint, testes e build)
├── docs/
│   ├── product/                      # Especificação de produto e decisões de escopo
│   ├── architecture/                 # Visão arquitetural, avaliação técnica e ADRs
│   └── operations/                   # Guia de deploy, operação, backup e troubleshooting
├── drizzle/
│   └── 0000_initial.sql              # Migration SQL inicial (tabelas, constraints e índices)
├── scripts/
│   └── create-operator.ts            # CLI administrativo para provisionamento de operadores
├── src/
│   ├── domain/                       # Regras puras, máquina de estados, schemas e projeção pública
│   ├── application/                  # Casos de uso de autenticação, fluxo público e administrativo
│   ├── infrastructure/
│   │   ├── auth/                     # Helpers de sessão para App Router e Route Handlers
│   │   ├── config/                   # Validação de ambiente e parametrização da organização parceira
│   │   ├── db/                       # Cliente Drizzle/PostgreSQL, schema e repositórios
│   │   └── security/                 # Hashing scrypt, sessões SHA-256, CSRF e rate limiting
│   ├── components/                   # Componentes de interface públicos e do painel administrativo
│   └── app/                          # Rotas App Router (/, /doar, /consultar, /admin/* e /api/*)
├── tests/
│   ├── unit/                         # Testes unitários de domínio, configuração e segurança
│   ├── integration/                  # Testes de integração de casos de uso e rotas HTTP
│   └── components/                   # Testes de interface do painel administrativo
├── .env.example                      # Modelo seguro de variáveis de ambiente
├── .gitignore                        # Regras de exclusão de dependências, builds e segredos
├── drizzle.config.ts                 # Configuração do Drizzle Kit (PostgreSQL)
├── eslint.config.mjs                 # Regras de lint e fronteiras entre camadas
├── LICENSE                           # Licença open source MIT
├── next.config.ts                    # Configuração do Next.js e cabeçalhos HTTP de segurança
├── package.json                      # Dependências e scripts do projeto
├── postcss.config.mjs                # Plugin PostCSS para Tailwind CSS v4
├── SECURITY.md                       # Política de divulgação responsável de vulnerabilidades
├── tsconfig.json                     # Configuração estrita do TypeScript
└── vitest.config.mts                 # Configuração do Vitest
```

---

## Documentação

- [Especificação de Produto (PRD)](docs/product/prd.md) e [Decisões de Produto](docs/product/assumptions-and-decisions.md)
- [Visão Geral de Arquitetura](docs/architecture/overview.md), [Avaliação Tecnológica](docs/architecture/technology-evaluation.md) e [Registros de Decisão Arquitetural (ADRs)](docs/architecture/adrs/)
- [Guia de Deploy e Operação](docs/operations/deploy-and-runbook.md)

---

## Licença

Projeto de código aberto sem fins lucrativos vinculado à atividade de extensão universitária (**ECOENG**), licenciado sob a [MIT License](LICENSE).
