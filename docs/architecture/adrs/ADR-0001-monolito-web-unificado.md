# ADR-0001: Adotar Arquitetura de Monólito Web Unificado com Separação em Camadas

- **Status**: `Accepted`
- **Dimensão Arquitetural**: Solução / Software
- **Decisores / Responsáveis**: Equipe EcoRecicla (ECOENG)
- **Requisitos / Drivers Vinculados**: `RF-01`..`RF-11`, `RNF-05`, `RNF-06`, `REST-01` (escopo enxuto), `REST-04` (simplicidade)

---

## 1. Contexto
O EcoRecicla é um sistema web acadêmico/social de pequeno porte (2 públicos, 4 tabelas relacionais, baixo volume comunitário) com orçamento estritamente **R$ 0,00** e foco em manutenção simplificada.

## 2. Problema
Definir se a aplicação deve ser construída como um único deploy web full-stack (monólito simples) ou dividida em aplicações separadas de frontend e backend com serviços/deploys independentes.

## 3. Decisão
Adotar um **Monólito Web Unificado** (1 único repositório, 1 único deploy), estruturado internamente em 4 camadas claras:
1. `src/domain/` — regras puras (máquina de estados, validações de domínio, protocolo, erros) sem dependência de framework ou banco;
2. `src/application/` — casos de uso e controle transacional;
3. `src/infrastructure/` — persistência SQL, segurança/sessões e configuração;
4. `src/app/` e `src/components/` — rotas HTTP/API e interface responsiva.

## 4. Alternativas Consideradas
### Alternativa A — Monólito Web Unificado *(Selecionada)*
- **Prós**: Deploy único, tipagem e validação compartilhadas ponta a ponta, zero configuração de CORS entre domínios, menor superfície de falha na hospedagem gratuita e ciclo de entrega enxuto.
- **Contras**: Frontend e backend escalam e são implantados juntos.
- **Motivo da decisão**: Totalmente proporcional ao porte do EcoRecicla, mantendo código limpo e testável sem complexidade acidental.

### Alternativa B — Frontend (SPA) e Backend (API) em projetos/hospedagens separados *(Rejeitada)*
- **Prós**: Deploy independente entre UI e API.
- **Contras**: Dobra pipelines/ambientes, exige CORS com cookies cross-origin (mais frágil em navegadores móveis), duplica contratos e aumenta esforço sem ganho real para o MVP.
- **Motivo da rejeição**: Complexidade prematura diante de `REST-01` e `REST-04`.

### Alternativa C — Microsserviços / Arquitetura Distribuída *(Rejeitada)*
- **Motivo da rejeição**: Explicitamente vedada por `REST-04` e desproporcional ao problema.

## 5. Consequências
- **Positivas**: Onboarding simples para futuros estudantes do ECOENG; testes unitários de domínio isolados e rápidos; transações ACID locais simples.
- **Negativas / Débitos Assumidos**: Caso surja um app mobile nativo no futuro, os endpoints `/api/*` já existirão, mas permanecerão acoplados ao mesmo deploy web até que eventual extração se justifique.
- **Critério de Validação**: `src/domain/` compila e executa testes unitários sem importar pacotes de Next.js nem de banco de dados.

## 6. Trade-offs
Sacrifica-se independência de deploy entre UI e API (desnecessária no MVP) em favor de simplicidade operacional, confiabilidade de cookies de sessão same-origin e baixa sobrecarga de manutenção.

## 7. Referências Relacionadas
- [Architecture Overview](../overview.md)
- [PRD do MVP](../../product/prd.md)
