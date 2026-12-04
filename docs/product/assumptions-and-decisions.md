# EcoRecicla — Registro de Decisões de Produto (PDR) e Premissas (Assumption Log)

Este documento preserva separadamente as **decisões de produto aprovadas** e as **hipóteses/premissas ainda não validadas empiricamente**, garantindo rigor epistêmico e evitando tratar suposições como requisitos fechados.

---

## 1. Product Decision Records (PDR)

### PDR-001 — Posicionamento institucional sem vínculo proprietário e parceria operacional
- **Status:** Aprovada
- **Contexto:** O sistema nasce no projeto de extensão universitária ECOENG e atenderá inicialmente a operação do Projeto Mãos de Ajudar.
- **Decisão:** Apresentar o **EcoRecicla / ECOENG** como uma ferramenta aberta de extensão universitária sem vínculo proprietário, exibindo o **Projeto Mãos de Ajudar** como organização social parceira responsável pela triagem e destinação (com informações da parceira parametrizadas).
- **Alternativas rejeitadas:** Hardcode institucional vinculando a propriedade do software a uma única entidade; arquitetura multi-tenant SaaS no MVP (complexidade injustificada).
- **Consequências:** Preserva caráter acadêmico, aberto e reaproveitável da iniciativa sem adicionar complexidade de multi-organização no MVP.

### PDR-002 — Logística combinada caso a caso e minimização de endereço (LGPD)
- **Status:** Aprovada
- **Contexto:** Não há estrutura fixa de coleta automatizada; entrega ou retirada é combinada caso a caso entre o Projeto Mãos de Ajudar e o doador.
- **Decisão:** Coletar apenas **bairro/região** (além de nome e contato) no cadastro público, não coletando endereço residencial completo, CPF ou RG.
- **Alternativas rejeitadas:** Coleta de CEP/rua/número ou módulo de agendamento de rotas (aumentaria risco LGPD e escopo sem necessidade real).
- **Consequências:** Reduz drasticamente exposição de dados pessoais e simplifica o formulário para o doador.

### PDR-003 — Upload de fotografias fora do MVP (melhoria futura prioritária)
- **Status:** Aprovada
- **Contexto:** O orçamento operacional é estritamente R$ 0,00. Armazenamento de imagens adiciona serviço externo de *object storage*, validação/compressão de arquivos e risco de cota gratuita.
- **Decisão:** Iniciar o MVP **sem upload de imagens**, compensando com campos estruturados claros (categoria, condição de funcionamento, estado de conservação e descrição) e documentando o envio de fotografias como melhoria futura prioritária.
- **Alternativas rejeitadas:** Incluir upload de 1–3 imagens já no MVP com storage de terceiros.
- **Consequências:** Reduz pontos de falha, simplifica hospedagem gratuita e mantém o fluxo leve para acesso móvel.

### PDR-004 — Acompanhamento em duas vias (Protocolo público sem PII + Painel da Organização)
- **Status:** Aprovada
- **Contexto:** Tanto o doador quanto a organização precisam de visibilidade do andamento da doação, mas exigir criação de conta para o doador aumentaria muito a fricção de uso.
- **Decisão:** Adotar controle em duas vias: (1) para o doador, emissão de código de protocolo não sequencial de alta entropia permitindo consulta pública apenas do status e linha do tempo pública (zero dados pessoais expostos); (2) para a organização, painel administrativo autenticado completo.
- **Alternativas rejeitadas:** Cadastro com login/senha para doadores (alta fricção no MVP); apenas tela estática de confirmação sem consulta posterior (perde transparência para o doador).
- **Consequências:** Entrega transparência à comunidade com baixo esforço técnico e conformidade com LGPD.

### PDR-005 — Perfil administrativo único com contas individuais
- **Status:** Aprovada
- **Contexto:** Equipe enxuta no Projeto Mãos de Ajudar, sem necessidade identificada de hierarquia complexa de permissões.
- **Decisão:** Manter um único perfil administrativo (`Operador`), porém com login individual por membro para garantir rastreabilidade real no histórico de movimentações (quem avaliou/recebeu/destinou).
- **Alternativas rejeitadas:** RBAC com múltiplos papéis (superadmin, triador, visualizador); senha única compartilhada (perde auditoria e segurança).
- **Consequências:** Máxima simplicidade de código mantendo rastreabilidade por pessoa no histórico.

### PDR-006 — Restrições estruturais: Orçamento R$ 0,00, Open Source e Continuidade
- **Status:** Aprovada
- **Contexto:** Projeto de extensão universitária com objetivo de permanecer funcional após o ciclo acadêmico inicial.
- **Decisão:** Todas as decisões de arquitetura, stack e hospedagem são condicionadas a: custo **R$ 0,00** sem armadilhas de cobrança, código aberto e manutenção simplificada.
- **Consequências:** Privilegia arquitetura monolítica/integrada enxuta e provedores gratuitos confiáveis com limites transparentes.

---

## 2. Assumption Log (Premissas, Hipóteses e Itens Pendentes)

| ID | Premissa / Hipótese / Pendência | Categoria | Impacto (1-5) | Incerteza (1-5) | Como Validar | Status |
|---|---|---|---|---|---|---|
| **A-01** | O fluxo de 7 status (sem estado intermediário de manutenção e sem lista rígida de itens proibidos) cobre a rotina real do Projeto Mãos de Ajudar. | Valor / Operacional | 4 | 2 | Validar diretamente com o responsável do Projeto Mãos de Ajudar durante o piloto. | Em validação |
| **A-02** | Doadores da comunidade conseguem descrever adequadamente o estado do equipamento sem foto usando campos estruturados (categoria, funcionamento, conservação, descrição). | Usabilidade / Valor | 3 | 3 | Observar os primeiros 10–15 cadastros reais com a organização; se houver muita dúvida na triagem, priorizar upload de fotos em uma próxima versão. | Pendente (pós-lançamento) |
| **A-03** | Doadores guardarão o código de protocolo exibido na tela para acompanhar o andamento (sem envio automático por e-mail/WhatsApp no MVP). | Usabilidade | 3 | 3 | Incluir botão de "Copiar protocolo" + instrução clara na tela de confirmação e verificar uso da consulta pública. | Premissa de MVP |
| **A-04** | O volume inicial de cadastros será baixo (dezenas a poucas centenas por mês), cabendo com folga em planos gratuitos de hospedagem e banco de dados. | Viabilidade Técnica / Custo | 4 | 2 | Confirmar estimativa aproximada com o Projeto Mãos de Ajudar e monitorar uso após publicação. | Premissa de MVP |
| **A-05** | O Projeto Mãos de Ajudar possui texto institucional curto, canal oficial de contato/redes e orientações específicas (se desejar) para exibição na página inicial. | Conteúdo / Operacional | 2 | 3 | Solicitar informações públicas oficiais ao contato do projeto e configurá-las via variáveis de ambiente (`PARTNER_ORG_*`) antes da publicação. | Pendente de insumo |
| **A-06** | Não há exigência de domínio próprio pago (`.org.br` / `.com.br`); subdomínio gratuito com HTTPS fornecido pela plataforma de hospedagem atende à operação inicial. | Infraestrutura / Custo | 3 | 2 | Confirmado com o uso de subdomínio HTTPS gratuito na Vercel Hobby (`ADR-0003`). | Confirmada |

---

## 3. Melhorias Futuras Mapeadas

Itens conscientemente deixados fora do MVP para preservar simplicidade e custo R$ 0,00:
1. **Upload opcional de fotografias (1 a 3 imagens)** no cadastro do equipamento para agilizar triagem visual pela organização.
2. **Notificação automática ao doador** (e-mail ou link rápido de WhatsApp) na emissão do protocolo e em atualizações relevantes de status.
3. **Exportação simples de relatórios** (CSV/PDF) dos itens recebidos e destinados para prestação de contas do ECOENG e do Projeto Mãos de Ajudar.
4. **Painel público de indicadores agregados de impacto** (ex.: total de equipamentos reaproveitados e destinados adequadamente — somente dados agregados sem PII) para fortalecer conscientização (ODS 4 e 12).
5. **Gestão de pontos de coleta / campanhas temporárias** caso o ECOENG realize mutirões presenciais periódicos.
