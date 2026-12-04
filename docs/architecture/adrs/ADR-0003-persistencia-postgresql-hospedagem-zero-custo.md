# ADR-0003: Adotar PostgreSQL no Neon Free e Hospedagem na Vercel Hobby (Custo R$ 0,00)

- **Status**: `Accepted`
- **Dimensão Arquitetural**: Dados / Infraestrutura / Deployment
- **Decisores / Responsáveis**: Equipe EcoRecicla (ECOENG)
- **Requisitos / Drivers Vinculados**: `RNF-01`, `RNF-04`, `RNF-06`, `REST-02` (custo R$ 0,00 e continuidade pós-disciplina), `REST-03` (não comercial / open source)

---

## 1. Contexto
O projeto exige custo operacional estritamente **R$ 0,00**, sem cartão de crédito obrigatório nem risco de cobrança automática, além de continuidade real após o término da disciplina (evitando serviços que apagam bancos em 30 dias ou pausam manualmente após 7 dias sem acesso).

## 2. Problema
Escolher a estratégia de banco de dados gerenciado e hospedagem web com HTTPS automático que suporte transações ACID (`RNF-04`) e hashing forte de senhas (`RNF-01`) a custo R$ 0,00.

## 3. Decisão
1. **Hospedagem da Aplicação:** **Vercel Hobby** (plano gratuito não comercial, sem cartão, HTTPS automático, deploy contínuo via GitHub, runtime Node.js com até 300s).
2. **Banco de Dados Relacional:** **PostgreSQL gerenciado no Neon Free** (plano gratuito sem cartão, 1 GB de armazenamento por projeto, 100 CU-h/mês, *scale-to-zero* com reativação automática sob demanda, sem expiração nem pausa manual).
3. **Conexão:** Utilizar URL *pooled* (`DATABASE_URL`) para execução da aplicação serverless e URL *direct* (`DATABASE_URL_DIRECT`) para migrations Drizzle e backups manuais (`pg_dump`).

## 4. Alternativas Consideradas
### Alternativa A — Vercel Hobby + Neon Free (PostgreSQL) *(Selecionada)*
- **Prós**: R$ 0,00 sem cartão, sem cobrança excedente, zero pausa manual/exclusão por inatividade, PostgreSQL ACID completo, runtime Node.js sem limite de 10 ms CPU.
- **Contras**: Cold start leve (~0,5–2s após 5 min ocioso); *Instant Restore* do plano Free limitado a 6h; uso estritamente não comercial no Hobby.
- **Motivo da decisão**: Única combinação gratuita verificada em docs oficiais que atende simultaneamente R$ 0,00, segurança (`RNF-01`), ACID (`RNF-04`) e continuidade pós-disciplina.

### Alternativa B — Cloudflare Workers Free + D1 *(Rejeitada)*
- **Motivo da rejeição**: Teto de 10 ms CPU/req no Workers Free colide com hashing forte de senhas (`RNF-01`).

### Alternativa C — Supabase Free / Render Free / PythonAnywhere Free / Fly.io *(Rejeitadas)*
- **Motivo da rejeição**: Supabase pausa manualmente em 7 dias; Render deleta Postgres Free em 30 dias; PythonAnywhere expira em 1 mês; Fly.io exige cartão após 7 dias com auto-cobrança Pay-As-You-Go.

## 5. Consequências
- **Positivas**: Apenas 2 serviços externos gerenciados, custo zero previsível, HTTPS nativo e alta portabilidade (PostgreSQL + Node.js padrão).
- **Negativas / Débitos Assumidos**: Janela curta de *Instant Restore* (6h) no Neon Free.
- **Riscos e Mitigações**: Documentar comando `pg_dump` no runbook operacional para backup periódico; manter código sem APIs proprietárias da Vercel para facilitar migração futura se necessário.
- **Critério de Validação**: Deploy funcional em HTTPS na Vercel conectado ao Neon Free, com migrations aplicadas e smoke test completo aprovado.

## 6. Trade-offs
Aceita-se um cold start leve na primeira requisição após inatividade (irrelevante para baixo volume comunitário) em troca de custo R$ 0,00 real e ausência de manutenção mensal manual.

## 7. Referências Relacionadas
- [Avaliação Tecnológica e Limites Oficiais Verificados](../technology-evaluation.md)
- [Architecture Overview](../overview.md)
