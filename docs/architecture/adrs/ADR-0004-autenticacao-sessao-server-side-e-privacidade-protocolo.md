# ADR-0004: Autenticação Administrativa com Sessões Server-Side e Privacidade da Consulta por Protocolo

- **Status**: `Accepted`
- **Dimensão Arquitetural**: Segurança / Dados / Integração
- **Decisores / Responsáveis**: Equipe EcoRecicla (ECOENG)
- **Requisitos / Drivers Vinculados**: `RF-03`, `RF-04`, `RF-05`, `RF-11`, `RN-12`, `RN-13`, `RNF-01`, `RNF-02`

---

## 1. Contexto
O sistema possui dois fluxos sensíveis à segurança e à LGPD:
1. Área administrativa restrita a contas individuais de operadores do Projeto Mãos de Ajudar (perfil único — `PDR-005`), operando em ambiente serverless sem Redis.
2. Consulta pública de acompanhamento por código de protocolo (`PDR-004`), que deve oferecer transparência ao doador sem vazar dados pessoais (PII) nem permitir enumeração de cadastros.

## 2. Problema
Garantir autenticação segura, revogável e protegida contra força bruta sem adicionar provedores externos pagos ou Redis, e garantir privacidade estrita na consulta pública de protocolos.

## 3. Decisão
1. **Armazenamento de Senhas (`RNF-01`):** Utilizar `crypto.scrypt` nativo do Node.js com sal aleatório de 16 bytes por usuário e comparação em tempo constante (`crypto.timingSafeEqual`), zero dependências nativas C++.
2. **Sessões Opacas Server-Side:** Ao autenticar, gerar token aleatório de 32 bytes (CSPRNG), gravar apenas seu hash **SHA-256** na tabela `sessoes` (com expiração de 12 horas) e enviar o token bruto em cookie `HttpOnly`, `Secure` (em produção) e `SameSite=Lax`. Logout remove a sessão da tabela imediatamente.
3. **Proteção contra Força Bruta sem Redis (`RNF-02`):** Combinar rate limiting por IP na rota de login com contadores persistidos (`tentativas_falhas` e `bloqueado_ate`) na tabela `operadores` (após 5 tentativas inválidas consecutivas, bloquear login temporariamente por 15 minutos). Falhas de credenciais retornam `401` genérico (com verificação simulada de hash para mitigar *timing attacks*); durante o bloqueio temporário, o servidor retorna `423` com orientação clara ao operador legítimo.
4. **Provisionamento de Operadores (`RF-11`):** Inexistência de rota pública de cadastro administrativo; criação de contas via script CLI administrativo (`npm run operator:create`).
5. **Consulta Pública por Protocolo sem PII (`RN-12`, `RN-13`):**
   - Código de protocolo não sequencial: `ECO-AAAA-XXXXXXXX` (8 caracteres gerados com `crypto.randomBytes` em alfabeto de 32 símbolos sem ambiguidade, $> 10^{12}$ combinações).
   - Projeção explícita em DTO público (`PublicProtocolDTO`) retornando apenas protocolo, categoria, marca/modelo, status atual, data de criação e linha do tempo de eventos públicos (`status_novo`, `observacao_publica`, `criado_em`) — **nunca** `doador_nome`, `doador_telefone`, `doador_email`, `doador_bairro` nem `observacao_interna`.

## 4. Alternativas Consideradas
### Alternativa A — Sessões opacas no PostgreSQL + `scrypt` nativo + DTO público estrito *(Selecionada)*
- **Prós**: Zero serviço externo extra, logout real imediato, sem dependência de binários C++ (`bcrypt`/`argon2` frequentemente quebram em builds Windows/serverless), proteção anti-força-bruta persistente entre instâncias serverless.
- **Contras**: 1 consulta indexada leve à tabela `sessoes` por requisição autenticada (custo desprezível no volume do EcoRecicla).

### Alternativa B — JWT stateless em `localStorage` ou cookie *(Rejeitada)*
- **Motivo da rejeição**: `localStorage` é vulnerável a XSS; JWT stateless dificulta revogação imediata no logout/desativação de operador.

### Alternativa C — Provedor de Identidade externo (Auth0 / Clerk / NextAuth OAuth) *(Rejeitada)*
- **Motivo da rejeição**: Introduz dependência externa adicional, risco de limites de plano gratuito e complexidade desnecessária para um punhado de contas de operadores.

## 5. Consequências
- **Positivas**: Segurança proporcional padrão OWASP, conformidade prática com LGPD (minimização e isolamento de PII) e código 100% auditável.
- **Negativas / Débitos Assumidos**: Sessões expiradas acumulam linhas pequenas na tabela `sessoes` (mitigado com limpeza oportunista no login/logout).
- **Critério de Validação**: Testes automatizados validando (a) bloqueio `401` sem cookie válido, (b) invalidação após logout, (c) lockout após 5 erros de senha e (d) ausência absoluta de campos `doador_*` e `observacao_interna` no payload de `GET /api/protocolos/:codigo`.

## 6. Trade-offs
Prioriza-se revogabilidade imediata, zero serviços externos e privacidade por construção em vez de autenticação stateless distribuída. No fluxo de lockout, aceita-se conscientemente o trade-off de retornar `423` para orientar o operador legítimo temporariamente bloqueado, mitigado por rate limiting por IP, provisionamento restrito via CLI e ausência de auto-cadastro público.

## 7. Referências Relacionadas
- [Architecture Overview](../overview.md)
- [PRD — RNF-01, RNF-02, RN-12, RN-13](../../product/prd.md)
