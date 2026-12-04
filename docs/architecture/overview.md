# Architecture Overview — EcoRecicla (MVP)

- **Status:** Aprovada e Implementada (ADRs formalizados em `docs/architecture/adrs/`)
- **Documentos de Origem:** [PRD e Regras de Negócio](../product/prd.md) | [PDRs e Assumption Log](../product/assumptions-and-decisions.md) | [Avaliação Tecnológica](./technology-evaluation.md)
- **Porte da Documentação:** Enxuto / Proporcional a MVP de pequeno porte (C4 Níveis 1 e 2, ER, Fluxo de Sequência e Segurança essencial)

---

## 1. Visão Geral, Objetivos e Princípios Arquiteturais

O **EcoRecicla** é uma aplicação web de pequeno porte vinculada ao projeto de extensão universitária **ECOENG**, em parceria operacional com o **Projeto Mãos de Ajudar**, para conectar a comunidade (intenção de doação de eletrônicos + acompanhamento por protocolo) à equipe responsável pela avaliação, recebimento físico e encaminhamento final.

**Princípios estruturantes desta arquitetura:**
1. **Monólito Web Unificado (1 aplicação, 1 banco, 1 deploy):** evita separar frontend e backend em repositórios/servidores independentes, eliminando CORS complexo, duplicação de contratos e múltiplos pontos de falha na hospedagem gratuita.
2. **Núcleo de Domínio Puro e Testável:** a máquina de estados (`RN-05`, `RN-06`), validações de negócio (`RN-02`, `RN-07`, `RN-08`), geração de protocolo (`RN-13`) e sanitização pública (`RN-12`) vivem isolados da interface e do banco de dados, permitindo testes unitários rápidos e confiáveis.
3. **Privacidade e Segurança por Padrão:** nenhuma rota pública retorna dados pessoais (PII) ou notas internas; toda rota administrativa valida sessão server-side no servidor; transições de status e gravação de histórico são atômicas em transação SQL.
4. **Custo R$ 0,00 e Baixa Manutenção:** arquitetura desenhada para operar com apenas 2 serviços gerenciados gratuitos sem cartão de crédito e sem expiração/pausa manual.

---

## 2. Contexto do Sistema (C4 Nível 1 — System Context)

```mermaid
flowchart LR
    Comunidade["Comunidade (Doador)\nNavegador Mobile / Desktop"]
    Org["Organização Social\n(Projeto Mãos de Ajudar)\nOperadores Autenticados"]
    Sistema["EcoRecicla\nSistema Web de Gestão\nde Doações de Eletrônicos\n(Iniciativa ECOENG)"]

    Comunidade -->|"HTTPS: lê orientações, cadastra intenção\ne consulta status por protocolo (sem PII)"| Sistema
    Org -->|"HTTPS (autenticado): analisa cadastros,\nconfirma recebimento físico, registra destino\ne cadastra entregas presenciais"| Sistema
    Org -.->|"Contato direto fora do sistema\n(WhatsApp / Telefone / E-mail)\npara combinar logística caso a caso"| Comunidade
```

---

## 3. Visão de Containers e Responsabilidades (C4 Nível 2)

```mermaid
flowchart TB
    User["Navegador\n(Comunidade / Operador)"]

    subgraph AppHost["Hospedagem Web Gerenciada (HTTPS Nativo — R$ 0,00)"]
        subgraph WebApp["Aplicação Web Unificada (Monólito Modular Simples)"]
            UI["Camada de Apresentação\nPáginas Públicas + Painel Admin"]
            API["Camada de Transporte / Rotas HTTP\nValidação de Entrada, Auth Middleware, Erros"]
            UseCases["Camada de Aplicação (Serviços / Casos de Uso)\nOrquestração + Controle Transacional"]
            Domain["Camada de Domínio (Pura)\nMáquina de Estados, Regras RN-01..RN-14, Protocolo"]
            Repo["Camada de Persistência (Repositórios / ORM)\nConsultas Parametrizadas e Migrations"]
        end
    end

    DB[("Banco Relacional Gerenciado\nPostgreSQL ACID — R$ 0,00\n(operadores, sessoes, equipamentos,\nhistorico_movimentacoes)")]

    User -->|"HTTPS"| UI
    User -->|"HTTPS (JSON / Form)"| API
    UI --> API
    API --> UseCases
    UseCases --> Domain
    UseCases --> Repo
    Repo -->|"TLS / SQL Pooled"| DB
```

### Por que NÃO separar Frontend e Backend em projetos/hospedagens diferentes?
- Um monólito web unificado mantém **separação lógica clara** (UI, rotas HTTP, casos de uso, domínio e repositórios em pastas distintas) sem pagar o custo operacional de manter 2 pipelines, 2 domínios, configuração de CORS entre origens e sincronização manual de DTOs.
- Caso o projeto cresça no futuro (ex.: aplicativo mobile), os endpoints HTTP/JSON da camada de transporte já estarão organizados para serem consumidos externamente.

---

## 4. Organização Interna de Pastas e Responsabilidades

Estrutura lógica de referência (adaptada à convenção da stack aprovada):

```text
src/
├── domain/                  # Regras puras (zero dependência de framework ou banco)
│   ├── equipment-status.ts  # Enum dos 7 status + matriz de transições válidas (RN-05, RN-06)
│   ├── equipment-rules.ts   # Validação de destinação obrigatória (RN-07), dedup (RN-10), protocolo (RN-13)
│   └── errors.ts            # Erros de domínio tipados (ValidationError, InvalidTransitionError, etc.)
├── application/             # Casos de uso orquestrando domínio + persistência + transação
│   ├── create-public-donation.ts
│   ├── lookup-protocol.ts
│   ├── register-presencial-equipment.ts
│   ├── transition-equipment-status.ts
│   ├── list-equipments-admin.ts
│   └── auth-service.ts
├── infrastructure/          # Detalhes técnicos isolados
│   ├── db/                  # Conexão pooled, schema/migrations e repositórios SQL
│   ├── security/            # Hash de senha (scrypt/Argon2), sessão opaca, cookies seguros
│   └── config/              # Leitura validada de variáveis de ambiente + dados da organização parceira (RN-14)
├── app/ (ou routes/views)   # Rotas HTTP/API e páginas (Público: /, /doar, /consultar; Admin: /admin/*)
└── components/              # Componentes visuais reutilizáveis (formulários, badges de status, layout)
tests/
├── unit/                    # Testes rápidos das regras de domínio e máquina de estados
└── integration/             # Testes dos fluxos completos (API/casos de uso + privacidade + auth)
```

---

## 5. Modelagem do Banco de Dados (Diagrama ER)

Apenas **4 tabelas relacionais**, refletindo exatamente o MVP sem antecipar funcionalidades futuras:

```mermaid
erDiagram
    OPERADORES ||--o{ SESSOES : "possui"
    OPERADORES ||--o{ HISTORICO_MOVIMENTACOES : "registra"
    EQUIPAMENTOS ||--|{ HISTORICO_MOVIMENTACOES : "possui_historico"

    OPERADORES {
        uuid id PK
        varchar nome
        varchar email UK
        varchar senha_hash
        boolean ativo
        int tentativas_falhas
        timestamp bloqueado_ate
        timestamp criado_em
        timestamp atualizado_em
    }

    SESSOES {
        uuid id PK
        uuid operador_id FK
        varchar token_hash UK
        timestamp expira_em
        timestamp criado_em
    }

    EQUIPAMENTOS {
        uuid id PK
        varchar protocolo UK
        varchar origem "COMUNIDADE | PRESENCIAL"
        varchar status "7 estados RN-05"
        varchar doador_nome
        varchar doador_telefone
        varchar doador_email
        varchar doador_bairro
        varchar categoria
        varchar marca
        varchar modelo
        varchar condicao_funcionamento
        varchar estado_conservacao
        text descricao
        boolean consentimento_privacidade
        varchar assinatura_dedup
        timestamp recebido_em
        timestamp criado_em
        timestamp atualizado_em
    }

    HISTORICO_MOVIMENTACOES {
        uuid id PK
        uuid equipamento_id FK
        varchar status_anterior "nullable na criação"
        varchar status_novo
        uuid operador_id FK "nullable se Comunidade"
        varchar autor_rotulo "Comunidade ou nome do operador"
        text observacao_publica "visível no protocolo"
        text observacao_interna "somente painel admin"
        timestamp criado_em
    }
```

### Decisões-chave da Modelagem de Dados
1. **Integridade na base e na aplicação:** `CHECK` constraints (ou enums SQL) para `origem`, `status`, `condicao_funcionamento` e `estado_conservacao`; chave única em `equipamentos.protocolo` e `operadores.email`.
2. **Índices essenciais:**
   - `equipamentos(protocolo)` (único — consulta pública rápida).
   - `equipamentos(status, criado_em DESC)` (filtros e listagem paginada do painel admin).
   - `equipamentos(assinatura_dedup, criado_em DESC)` (verificação rápida anti-duplicidade em janela de 5 min — `RN-10`).
   - `historico_movimentacoes(equipamento_id, criado_em ASC)` (linha do tempo ordenada).
   - `sessoes(token_hash)` (único — validação rápida de sessão autenticada).
3. **Sem exclusão física (`DELETE`) no fluxo administrativo (`RN-11`):** solicitações canceladas ou duplicadas mudam para `CANCELADO`, preservando rastreabilidade completa.
4. **Entrega presencial com doador anônimo (`RN-09`):** quando `origem = PRESENCIAL`, `doador_nome`, contato e bairro podem ser opcionais (preenchidos se o doador informar no local). Quando `origem = COMUNIDADE`, a aplicação e constraint garantem todos os campos da `RN-02`.

---

## 6. Fluxos Principais (Cadastro, Consulta Pública e Avaliação)

```mermaid
sequenceDiagram
    actor Doador as Comunidade (Doador)
    participant App as EcoRecicla (App + Domínio)
    participant DB as PostgreSQL
    actor Op as Operador (Projeto Mãos de Ajudar)

    Note over Doador,DB: 1. Cadastro Público (RF-02, RF-03, RN-02, RN-10)
    Doador->>App: POST /api/doacoes (dados + aceite LGPD)
    App->>App: Valida schema e normaliza assinatura_dedup
    App->>DB: Verifica duplicidade recente (5 min)
    App->>DB: BEGIN: INSERT equipamentos (AGUARDANDO_AVALIACAO) + INSERT historico
    DB-->>App: COMMIT OK
    App-->>Doador: 201 Created + Código de Protocolo (ex: ECO-2026-8F4K2M9Q)

    Note over Doador,DB: 2. Consulta Pública por Protocolo (RF-04, RN-12, RN-13)
    Doador->>App: GET /api/protocolos/ECO-2026-8F4K2M9Q
    App->>DB: SELECT equipamento + historico (somente campos públicos)
    App-->>Doador: 200 OK (status, categoria, marca/modelo, linha do tempo pública — ZERO PII)

    Note over Op,DB: 3. Triagem, Recebimento Físico e Destinação (RF-09, RN-05..RN-08)
    Op->>App: PATCH /api/admin/equipamentos/:id/status (cookie sessão)
    App->>App: Valida sessão + valida transição na máquina de estados + exige motivo se final/cancelado
    App->>DB: BEGIN: UPDATE equipamentos (status + recebido_em se RECEBIDO) + INSERT historico
    DB-->>App: COMMIT OK
    App-->>Op: 200 OK (equipamento atualizado + histórico)
```

---

## 7. Contratos de API, Validação, Segurança e Tratamento de Erros

### 7.1. Superfície HTTP enxuta (Restrita ao MVP)
- **Rotas Públicas:**
  - `GET /` — Página inicial institucional/educativa (ECOENG + Projeto Mãos de Ajudar).
  - `GET /doar` e `POST /api/doacoes` — Formulário e criação de intenção de doação.
  - `GET /consultar` e `GET /api/protocolos/:codigo` — Consulta pública sem PII.
- **Rotas de Autenticação:**
  - `GET /admin/login`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- **Rotas Administrativas (todas exigem sessão válida no servidor):**
  - `GET /admin` — Painel (resumo de contadores + listagem paginada e filtrada).
  - `GET /admin/equipamentos/:id` — Detalhe completo + histórico + formulário de transição de status.
  - `GET /admin/equipamentos/novo` — Cadastro de equipamento recebido presencialmente (`RF-10`).
  - `GET /api/admin/equipamentos` — Listagem paginada (`page`, `pageSize <= 50`, `status`, `categoria`, `q`) + contadores por status.
  - `POST /api/admin/equipamentos` — Cadastro presencial (inicia em `RECEBIDO`).
  - `GET /api/admin/equipamentos/:id` — Detalhe completo (incluindo contato e notas internas).
  - `PATCH /api/admin/equipamentos/:id/status` — Transição controlada de status + observação pública/interna.

### 7.2. Segurança e Privacidade Proporcionais (OWASP + LGPD)
- **Autenticação (`RNF-01`):**
  - Senhas com hash forte salgado (`scrypt` com parâmetros seguros ou `Argon2id`) + comparação em tempo constante (`timingSafeEqual`).
  - Sessões armazenadas na tabela `sessoes` via hash SHA-256 do token aleatório (256 bits), enviadas em cookie `HttpOnly`, `Secure` (em produção), `SameSite=Lax`, com expiração (ex.: 12h/24h) e invalidação real no logout.
  - Bloqueio temporário contra força bruta via `tentativas_falhas` + `bloqueado_ate` na tabela `operadores` (ex.: 5 falhas consecutivas → espera de 15 min) — funciona em ambiente serverless sem Redis.
  - Provisionamento de operadores (`RF-11`): script CLI seguro (`seed/create-operator`) executado localmente apontando para o banco, eliminando qualquer rota pública de criação de admin.
- **Proteção de Dados e Entrada (`RNF-02`, `RN-12`):**
  - Validação estrita de entrada com schema explícito (rejeitando campos extras / *mass assignment*).
  - Protocolo gerado com CSPRNG em alfabeto sem ambiguidade (`ECO-2026-XXXXXXXX`, 8 caracteres → $> 10^{12}$ combinações), tornando enumeração inviável.
  - Projeção explícita de colunas (DTO público separado do DTO administrativo) na consulta por protocolo, garantindo que `doador_*` e `observacao_interna` nunca saiam do servidor em rotas públicas.
  - Respostas de erro padronizadas (`{ error: { code, message, fieldErrors? } }`), sem *stack traces* ou detalhes SQL ao cliente; cabeçalhos básicos de segurança (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).
  - Zero cache HTTP (`Cache-Control: no-store`) em respostas de API autenticadas e consulta de protocolo.

---

## 8. Estratégia de Hospedagem, Variáveis de Ambiente e Backup (Produção)

- **Topologia de Produção (2 serviços apenas, R$ 0,00):**
  1. **Aplicação Web Unificada** na **Vercel Hobby** (deploy automático a partir da branch `main` do GitHub, HTTPS/TLS automático com renovação gerenciada, subdomínio gratuito `*.vercel.app` ou domínio institucional opcional).
  2. **PostgreSQL Gerenciado** no **Neon Free** (conexão TLS obrigatória `sslmode=require`, URL *pooled* para runtime e URL *direct* para migrations).
- **Variáveis de Ambiente (nunca versionadas no Git; documentadas em `.env.example`):**
  - `DATABASE_URL` (conexão pooled do Neon para a aplicação)
  - `DATABASE_URL_DIRECT` (conexão direta para executar migrations)
  - `APP_URL` (URL pública para validação de origem/CSRF)
  - `PARTNER_ORG_NAME`, `PARTNER_ORG_DESCRIPTION`, `PARTNER_ORG_CONTACT` (parametrização da organização parceira — `RN-14`)
- **Backup e Recuperação:**
  - *Instant Restore* nativo do Neon Free (janela de 6h) para erros operacionais imediatos.
  - Script e instrução documentada no runbook (`pg_dump`) para backup manual periódico pelo responsável do ECOENG/Projeto Mãos de Ajudar.

---

## 9. Estratégia de Testes

1. **Testes Unitários (Domínio puro — execução < 2s):**
   - Todas as transições válidas e inválidas da máquina de estados (`RN-05`, `RN-06`), garantindo a invariante de recebimento físico obrigatório antes de aprovação/doação/reciclagem e imutabilidade de estados finais.
   - Obrigatoriedade de resumo/motivo em destinações finais e cancelamento (`RN-07`, `RN-08`).
   - Validação de campos obrigatórios, contato, aceite LGPD (`RN-02`, `RN-03`) e geração de protocolo não sequencial (`RN-13`).
   - Cálculo da assinatura anti-duplicidade (`RN-10`) e projeção de DTO público sem PII (`RN-12`).
2. **Testes de Integração (Casos de uso / Rotas HTTP):**
   - Fluxo completo: cadastro público → bloqueio de duplicidade imediata → consulta pública sem PII → login admin → proteção 401 sem sessão → transição atômica gravando histórico → cadastro presencial iniciando em `RECEBIDO` (`CA-01`..`CA-10`).
3. **Verificação Manual / Smoke Test pré-deploy e pós-deploy:**
   - Responsividade mobile/desktop, acessibilidade básica de formulário e validação ponta a ponta em produção HTTPS (`CA-11`).

---

## 10. Rastreabilidade Resumida

| Requisito / Regra | Componente / Mecanismo Arquitetural | Validação Prevista |
|---|---|---|
| `RF-01`, `RN-14` | Página `/` + `config/` parametrizável (ECOENG + Projeto Mãos de Ajudar) | `CA-01` + inspeção visual |
| `RF-02`, `RF-03`, `RN-01..03`, `RN-10` | `POST /api/doacoes` + validação schema + `assinatura_dedup` + CSPRNG protocolo | `CA-02`, `CA-03` (unit + integração) |
| `RF-04`, `RN-12`, `RN-13` | `GET /api/protocolos/:codigo` + DTO público estrito (sem `doador_*` / `observacao_interna`) | `CA-04` (teste de vazamento PII) |
| `RF-05`, `RF-11`, `RNF-01` | `auth-service` + `scrypt`/hash forte + `sessoes` + cookie `HttpOnly/Secure/SameSite` + CLI seed | `CA-05` (teste 401/login/logout/lockout) |
| `RF-06..10`, `RN-04..09`, `RN-11`, `RNF-04` | `equipment-status` + `transition-equipment-status` + transação SQL atômica + `historico_movimentacoes` | `CA-06`..`CA-10` (unit + integração) |
| `REST-01..04`, `RNF-03`, `RNF-06` | Monólito unificado Vercel Hobby + Neon Free (R$ 0,00) + migrations + UI responsiva | `CA-11` + deploy em produção |
