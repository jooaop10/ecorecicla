# ADR-0002: Adotar Next.js (App Router, TypeScript), Drizzle ORM, Zod e Vitest

- **Status**: `Accepted`
- **Dimensão Arquitetural**: Decisões Tecnológicas / Software
- **Decisores / Responsáveis**: Equipe EcoRecicla (ECOENG)
- **Requisitos / Drivers Vinculados**: `RF-01`..`RF-11`, `RNF-01`, `RNF-03`, `RNF-05`, `REST-01`, `REST-03`

---

## 1. Contexto
Definida a arquitetura de monólito web unificado (`ADR-0001`) e a estratégia de hospedagem gratuita (`ADR-0003`), avaliou-se de forma neutra ([technology-evaluation.md](../technology-evaluation.md)) três stacks viáveis: Next.js (TS), SvelteKit (TS) e Django 5.2 LTS (Python).

## 2. Problema
Selecionar a stack de desenvolvimento que entregue o MVP com baixo atrito de hospedagem R$ 0,00, segurança server-side completa, alta testabilidade e facilidade de manutenção futura pela comunidade acadêmica do ECOENG.

## 3. Decisão
Adotar a **Opção 1** da avaliação tecnológica:
- **Linguagem e Framework Web:** **TypeScript** + **Next.js (App Router, runtime Node.js)**
- **Estilização:** **Tailwind CSS** (UI responsiva *mobile-first* sem bibliotecas pesadas)
- **Validação de Entrada:** **Zod** (esquemas explícitos compartilháveis entre cliente e servidor, prevenindo *mass assignment*)
- **Acesso a Dados e Migrations:** **Drizzle ORM + Drizzle Kit** (SQL tipado, leve para cold start serverless, migrations SQL versionadas)
- **Testes Automatizados:** **Vitest** (testes unitários de domínio e testes de integração de casos de uso/handlers)

## 4. Alternativas Consideradas
### Alternativa A — Next.js (App Router, TS) + Drizzle ORM *(Selecionada)*
- **Prós**: Suporte nativo na Vercel Hobby; 1 única linguagem ponta a ponta; runtime Node.js completo suportando `crypto.scrypt` nativo (zero binário C++ frágil); React/TS amplamente conhecido para continuidade no ECOENG; portátil para qualquer servidor Node/Docker.
- **Contras**: Exige disciplina para desabilitar cache em rotas dinâmicas (`force-dynamic` / `Cache-Control: no-store`).
- **Motivo da decisão**: Maior pontuação na matriz ponderada (126/130) e menor atrito de implantação e manutenção.

### Alternativa B — SvelteKit + Drizzle ORM *(Rejeitada)*
- **Prós**: Bundle menor e modelo de formulários enxuto.
- **Contras**: Menor adoção em ambiente universitário em comparação com React/Next.js.
- **Motivo da rejeição**: Menor facilidade de passagem de bastão acadêmica (117/130).

### Alternativa C — Django 5.2 LTS + Templates/HTMX *(Rejeitada)*
- **Prós**: ORM/Auth/CSRF maduros em Python.
- **Contras**: Adaptação menos nativa em runtime serverless na Vercel (WhiteNoise, pooling, cold start Python maior).
- **Motivo da rejeição**: Maior atrito de hospedagem gratuita R$ 0,00 sem expiração (109,5/130).

## 5. Consequências
- **Positivas**: Desenvolvimento rápido com tipagem estática do banco até a UI; zero dependência de serviços extras; testes locais rápidos.
- **Negativas / Débitos Assumidos**: Necessidade de configurar explicitamente `dynamic = "force-dynamic"` e `Cache-Control: no-store` nas rotas de protocolo e painel administrativo.
- **Critério de Validação**: `npm run build`, `npm run lint`, `npx tsc --noEmit` e `npm test` passando integralmente sem avisos críticos.

## 6. Trade-offs
Aceita-se o ecossistema React/Next.js (ligeiramente mais pesado no cliente que HTML puro/Svelte) em troca de integração sem atrito com a hospedagem R$ 0,00 e maior familiaridade para manutenção futura.

## 7. Referências Relacionadas
- [Avaliação Tecnológica](../technology-evaluation.md)
- [ADR-0001](./ADR-0001-monolito-web-unificado.md)
- [ADR-0003](./ADR-0003-persistencia-postgresql-hospedagem-zero-custo.md)
