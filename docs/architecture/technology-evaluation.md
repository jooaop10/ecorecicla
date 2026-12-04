# Avaliação Tecnológica e Estratégia de Hospedagem (R$ 0,00) — EcoRecicla

- **Status:** Concluída — **Opção 1 selecionada** (Next.js App Router + TypeScript + Drizzle ORM + PostgreSQL Neon Free + Vercel Hobby) — ver [`docs/architecture/adrs/`](./adrs/)
- **Requisitos e Restrições Vinculados:** `RF-01`..`RF-11`, `RN-01`..`RN-14`, `RNF-01`..`RNF-07`, `REST-01` (escopo enxuto), `REST-02` (R$ 0,00 sem cobrança surpresa e continuidade pós-disciplina), `REST-03` (open source), `REST-04` (simplicidade)
- **Dimensão:** Decisões Tecnológicas, Persistência e Infraestrutura/Hospedagem
- **Pesquisa Base:** Verificação direta na documentação oficial dos provedores e frameworks avaliados

---

## 1. Classificação do Contexto Tecnológico

| Item | Classificação | Origem / Evidência | Impacto na Seleção |
|---|---|---|---|
| **Orçamento R$ 0,00 (sem cartão / sem cobrança surpresa)** | `Obrigatória` | `REST-02` / `PDR-006` | Elimina serviços pagos ou trials com auto-cobrança |
| **Continuidade pós-entrega acadêmica (sem exclusão em 30d / pausa manual em 7d)** | `Obrigatória` | `REST-02` | Elimina bancos gratuitos que expiram ou exigem login frequente |
| **Código aberto e ferramenta sem vínculo proprietário** | `Obrigatória` | `REST-03` / `PDR-001` | Exige licenças permissivas e baixa dependência de lock-in |
| **Escopo enxuto e baixa sobrecarga operacional** | `Obrigatória` | `REST-01` / `REST-04` | Favorece monólito web unificado (1 projeto, 1 deploy) |
| **Vercel Hobby (hospedagem web + HTTPS)** | `Selecionada` | `ADR-0003` | Hospedagem gratuita não comercial com HTTPS automático |
| **Neon Free (PostgreSQL gerenciado)** | `Selecionada` | `ADR-0003` | Persistência ACID sem expiração nem pausa manual |
| **Next.js (App Router) + Drizzle ORM** | `Selecionada` | `ADR-0002` | Stack adotada (TypeScript ponta a ponta) |
| **SvelteKit + Drizzle ORM** | `Descartada` | `ADR-0002` | Viável, porém menor familiaridade em ambiente acadêmico |
| **Django 5.2 LTS (Templates + HTMX)** | `Descartada` | `ADR-0002` | Maior atrito de adaptação em runtime serverless |
| **Hono + Cloudflare Workers Free + D1** | `Descartada` *(bloqueio em RNF-01)* | `ADR-0003` | Restrição de 10 ms CPU/req impede hash forte no plano gratuito |

---

## 2. Verificação de Plataformas de Hospedagem e Bancos Gratuitos (Fontes Oficiais)

Antes de escolher frameworks, foram verificados os limites reais e condições de suspensão/cobrança dos planos gratuitos para evitar armadilhas comuns em projetos acadêmicos:

| Serviço | Cartão obrigatório? | Limites gratuitos relevantes | Política de inatividade / expiração | Veredito para o EcoRecicla |
|---|---|---|---|---|
| **Vercel Hobby** *(App Web + API + HTTPS)* | **Não** | 100 GB bandwidth/mês; 1M invocações/mês; 4 CPU-h ativas/mês; timeout até 300s (Fluid Compute); runtimes Node.js e Python. | **Não pausa nem deleta por inatividade.** Sem cobrança excedente (pausa até próximo ciclo se estourar cota). Restrito a uso **não comercial** (compatível com extensão universitária). | **Selecionada** |
| **Neon Free** *(PostgreSQL gerenciado)* | **Não** | 1 GB storage/projeto; 100 CU-horas/mês; PostgreSQL ACID completo; 6h de *Instant Restore*. | Scale-to-zero após 5 min ocioso; **acorda automaticamente** na próxima query (~centenas de ms). **Sem expiração nem pausa manual.** | **Selecionada** |
| **Cloudflare Workers Free + D1** | **Não** *(R2 exige, Workers+D1 não)* | 100k req/dia; **10 ms CPU/req**; D1: 500 MB/DB, 5M leituras/dia, 100k escritas/dia, Time Travel 7d. | Sem pausa/expiração por inatividade; sem cold start relevante. | **Restrita por RNF-01** *(10 ms CPU/req bloqueia Argon2id/bcrypt/scrypt seguro no Free)* |
| **Supabase Free** *(PostgreSQL)* | Não | 500 MB DB; 5 GB egress. | **Pausa automaticamente após 7 dias sem tráfego** e exige **restauração manual no painel**. | **Descartada** *(risco alto de ficar fora do ar após a disciplina)* |
| **Render Free** *(Web + Postgres)* | Não | 750 h/mês Web; Postgres temporário. | Web hiberna em 15 min (~50–60s cold start). **Free Postgres expira e é deletado após 30 dias (+14d carência).** | **Descartada** *(inviável para dados persistentes)* |
| **PythonAnywhere Free** | Não | 512 MiB disco; 1 worker; apenas SQLite (MySQL grátis removido no plano gratuito). | **Expira a cada 1 mês** para contas novas, exigindo renovação manual mensal. | **Descartada** *(manutenção recorrente manual)* |
| **Railway Free** | Não | Trial 30d/$5; depois **$1/mês** fixo de crédito. | Serviços param se estourar $1/mês (combinar app + Postgres no mesmo $1 é frágil). | **Descartada** *(menos previsível que Vercel + Neon)* |
| **Fly.io** | **Sim** *(após 7 dias)* | Sem cartão: trial de 7 dias / $1. Com cartão: $5/mês, depois **cobra Pay-As-You-Go automaticamente**. | Risco de cobrança automática com cartão; sem cartão dura 7 dias. | **Descartada** *(viola REST-02)* |
| **GitHub Pages** | Não | Site estático apenas. | Não executa back-end nem acessa banco de dados com segurança. | **Descartada** *(não atende RF-02..RF-11)* |

> **Nota sobre Armazenamento de Imagens:** Conforme `PDR-003`, o upload de fotografias ficou fora do MVP, eliminando completamente a necessidade de um serviço externo de *object storage* (como Cloudflare R2 ou S3) nesta versão.

---

## 3. Alternativas Viáveis de Stack Completa (Aplicação + Banco + Hospedagem)

Todas as 3 alternativas avaliadas adotam **aplicação web unificada (monólito simples — 1 único repositório e 1 único deploy)** sobre **Vercel Hobby + Neon Free (PostgreSQL)**, evitando a complexidade desnecessária de manter dois deploys separados (CORS, 2 servidores, 2 pipelines).

### Opção 1 — Next.js (App Router, TypeScript) + Drizzle ORM + PostgreSQL (Neon Free) na Vercel Hobby *(Selecionada)*
- **Como funciona:** Um único projeto TypeScript que entrega as páginas públicas (SSR/HTML responsivo), o formulário de doação, a consulta de protocolo, as rotas de API e o painel administrativo autenticado em Node.js completo, conectado ao PostgreSQL do Neon via Drizzle ORM (migrations SQL versionadas e tipagem ponta a ponta).
- **Vantagens:**
  - Integração de primeira classe com Vercel Hobby e Neon Free (deploy automático via `git push`, zero configuração manual de WSGI/static files).
  - Uma única linguagem (TypeScript) para front-end, back-end, validação compartilhada (`Zod`) e testes (`Vitest`).
  - Runtime Node.js completo permite `crypto.scrypt` nativo (zero dependência C++ problemática em Windows/serverless) com segurança de nível OWASP (`RNF-01`).
  - Alta produtividade para construir interface limpa e responsiva com Tailwind CSS.
  - Alta portabilidade: padrão Node.js + PostgreSQL (pode rodar em Docker ou qualquer VPS no futuro sem reescrever o sistema).
- **Desvantagens:**
  - Exige cuidado explícito para desabilitar cache em rotas dinâmicas (consulta de protocolo e painel admin).
  - Cold start leve (~0,5–2s na 1ª requisição após ociosidade do Neon/Vercel).
- **Complexidade:** Desenvolvimento **Baixa** | Hospedagem **Muito Baixa**.
- **Custo:** **R$ 0,00** (sem cartão).

### Opção 2 — SvelteKit (TypeScript) + Drizzle ORM + PostgreSQL (Neon Free) na Vercel Hobby
- **Como funciona:** Aplicação full-stack TypeScript com SvelteKit (`@sveltejs/adapter-vercel`), formulários progressivos (`form actions`), separação física clara entre servidor (`+page.server.ts`, `$lib/server`) e cliente, conectado ao mesmo PostgreSQL (Neon Free) via Drizzle ORM.
- **Vantagens:**
  - Mesma hospedagem R$ 0,00, Node.js completo, PostgreSQL ACID e portabilidade (`adapter-node`).
  - Menor JavaScript enviado ao navegador (ótimo para celulares) e modelo de formulários/SSR direto.
- **Desvantagens:**
  - Ecossistema e familiaridade acadêmica geralmente menores que React/Next.js; se quem for manter o projeto no ECOENG não conhecer Svelte, a manutenção futura fica menos imediata.
  - Mesmo cold start leve de Vercel + Neon.
- **Complexidade:** Desenvolvimento **Baixa a Média** | Hospedagem **Muito Baixa**.
- **Custo:** **R$ 0,00** (sem cartão).

### Opção 3 — Django 5.2 LTS (Python + Templates Server-Side + HTMX) + PostgreSQL (Neon Free) na Vercel Hobby (Python)
- **Como funciona:** Monólito clássico Python com Django 5.2 LTS, renderização HTML no servidor com Django Templates + HTMX para filtros dinâmicos, ORM/migrations, proteção CSRF e hash de senhas nativos, conectado ao Neon Free e implantado via runtime Python da Vercel Hobby.
- **Vantagens:**
  - "Baterias incluídas": ORM, migrations, autenticação de sessões, hashing seguro (`PBKDF2`/`Argon2`), proteção CSRF e validação de formulários prontos de fábrica.
  - Boa opção para equipes com forte afinidade com Python.
- **Desvantagens:**
  - Django foi concebido para servidores persistentes WSGI; na Vercel Hobby (serverless), exige configuração adicional para arquivos estáticos (WhiteNoise), pooling de banco (`CONN_MAX_AGE=0` + Neon pooled URL) e sofre cold start mais perceptível que Node.js.
  - Hospedagens Python gratuitas tradicionais foram descartadas por limitações críticas (PythonAnywhere expira em 1 mês; Render Free hiberna ~60s e deleta Postgres em 30 dias).
- **Complexidade:** Desenvolvimento **Baixa-Média** | Hospedagem **Média** (adaptação serverless).
- **Custo:** **R$ 0,00** (sem cartão).

---

## 4. Matriz Comparativa Ponderada (Escala 1–5)

| Critério (Derivado dos ASRs/Restrições) | Peso | Opção 1: Next.js + Drizzle + Neon/Vercel | Opção 2: SvelteKit + Drizzle + Neon/Vercel | Opção 3: Django + HTMX + Neon/Vercel |
|---|---|---|---|---|
| **Aderência funcional e RNF-01..07 (segurança, ACID, mobile)** | 5 | **5** (Node completo, Zod+Drizzle+PG) | **5** (Node completo, bundle leve) | **5** (Django auth/CSRF/ORM maduros) |
| **Velocidade de desenvolvimento e previsibilidade operacional** | 5 | **5** (setup nativo Vercel, 1 linguagem) | **4** (ótimo, depende de familiaridade) | **3,5** (ajuste serverless + static files) |
| **Simplicidade de hospedagem R$ 0 e continuidade (REST-02)** | 5 | **5** (nativo na Vercel + Neon) | **5** (adapter oficial Vercel + Neon) | **3,5** (Django em serverless menos nativo) |
| **Testabilidade e separação de camadas (RNF-05)** | 4 | **5** (Vitest + domínio TS puro) | **5** (Vitest + domínio TS puro) | **4,5** (pytest/Django TestCase) |
| **Manutenibilidade pós-disciplina (ECOENG)** | 4 | **4,5** (React/TS amplamente conhecido) | **3,5** (Svelte menos comum em graduação) | **4,5** (Python muito comum em graduação) |
| **Portabilidade / Baixo lock-in (REST-03)** | 3 | **4,5** (Node + PostgreSQL padrão) | **4,5** (Node + PostgreSQL padrão) | **5** (Python + PostgreSQL padrão) |
| **Pontuação Ponderada Total (máx. 130)** | — | **126,0** | **117,0** | **109,5** |

---

## 5. Decisão Consolidada e Limitações Conhecidas

- **Decisão Adotada:** **Opção 1 — Next.js (App Router, TypeScript) + Drizzle ORM + PostgreSQL (Neon Free) hospedado na Vercel Hobby**.
- **Limitações conhecidas aceitas conscientemente (com mitigação):**
  1. **Cold start leve** após 5 min de ociosidade (scale-to-zero do Neon + função serverless): aceitável para baixo volume comunitário; mitigado com feedback visual de carregamento (`RNF-03`) e conexão *pooled* do Neon.
  2. **Histórico de *Instant Restore* do Neon Free limitado a 6 horas:** mitigado fornecendo rotina documentada de backup manual (`pg_dump`) no [Guia de Deploy e Operação](../operations/deploy-and-runbook.md).
  3. **Uso estritamente não comercial no Vercel Hobby:** totalmente alinhado ao caráter acadêmico, gratuito e aberto do EcoRecicla (`REST-03`); caso necessário no futuro, a aplicação migra sem reescrita para qualquer host Node.js + PostgreSQL.
- **ADRs formalizados:** [`ADR-0001`](./adrs/ADR-0001-monolito-web-unificado.md) (Arquitetura Monólito Web Unificado), [`ADR-0002`](./adrs/ADR-0002-stack-nextjs-typescript-drizzle.md) (Escolha de Stack e ORM), [`ADR-0003`](./adrs/ADR-0003-persistencia-postgresql-hospedagem-zero-custo.md) (Persistência PostgreSQL + Hospedagem R$ 0,00) e [`ADR-0004`](./adrs/ADR-0004-autenticacao-sessao-server-side-e-privacidade-protocolo.md) (Autenticação com Sessão Server-Side e Privacidade da Consulta por Protocolo).
