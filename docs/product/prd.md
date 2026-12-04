# EcoRecicla — PRD do MVP, Requisitos e Regras de Negócio

- **Status:** Aprovado e Implementado (MVP)
- **Contexto:** Atividade de Extensão — Engenharia de Computação
- **Iniciativa:** EcoRecicla (vinculada ao projeto de extensão universitária **ECOENG**, ferramenta aberta e sem vínculo proprietário)
- **Organização Social Parceira (Operação):** **Projeto Mãos de Ajudar**
- **Arquitetura e Stack:** Monólito web unificado em 4 camadas (Next.js App Router, TypeScript, Tailwind CSS, Zod, Drizzle ORM, PostgreSQL / Neon Free e Vercel Hobby) — ver [`docs/architecture/adrs/`](../architecture/adrs/)

---

## 1. Contexto, Problema e Posicionamento

### 1.1. Problema que o sistema resolve
- **Problema central (confirmado):** Equipamentos eletrônicos sem utilização frequentemente permanecem parados até perderem a utilidade ou são descartados de forma inadequada (gerando lixo eletrônico / *e-waste*), desperdiçando oportunidades de reutilização, reparo e benefício social. Falta um canal simples e estruturado que conecte a comunidade à organização social responsável pela avaliação e destinação.
- **Dores operacionais (hipóteses de trabalho — ver `assumptions-and-decisions.md`):**
  - *Comunidade:* desconhecimento sobre como doar ou descartar corretamente e ausência de um canal transparente para disponibilizar o equipamento e acompanhar o encaminhamento.
  - *Projeto Mãos de Ajudar:* sem registro padronizado e histórico de status, o acompanhamento entre intenção de doação, recebimento físico e destinação final depende de controles informais, dificultando triagem e prestação de contas do impacto.

### 1.2. Posicionamento institucional (Sem vínculo proprietário)
O **EcoRecicla** é apresentado como uma **ferramenta aberta de extensão universitária vinculada ao projeto ECOENG**, sem vínculo de dono comercial ou proprietário. Na operação atual, atua em parceria com o **Projeto Mãos de Ajudar**, responsável por receber, avaliar e destinar os equipamentos.

### 1.3. Relação natural com as ODS
- **ODS 12 (Consumo e Produção Responsáveis — eixo principal):** estruturar o fluxo real de reaproveitamento, doação e reciclagem/descarte adequado de eletrônicos, medindo apenas destinações efetivamente confirmadas.
- **ODS 4 (Educação de Qualidade):** disponibilizar na página inicial informações claras e acessíveis sobre lixo eletrônico, reaproveitamento e cuidados básicos antes da doação.
- **ODS 17 (Parcerias e Meios de Implementação):** conectar universidade (ECOENG), comunidade e organização social (Projeto Mãos de Ajudar) em um fluxo concreto.

---

## 2. Público-Alvo, Perfis (JTBD) e Proposta de Valor

Não foram criadas personas demográficas artificiais; adotam-se os **dois perfis operacionais reais** com seus *Jobs to Be Done (JTBD)*:

| Perfil | Trabalho a Ser Feito (JTBD) | Proposta de Valor |
|---|---|---|
| **Comunidade (Doador)** | *Quando* tenho um equipamento eletrônico sem uso em casa, *quero* entender como doá-lo/descartá-lo corretamente, disponibilizá-lo rapidamente sem criar conta e acompanhar o andamento, *para* contribuir com o meio ambiente e com uma causa social com confiança. | Canal público simples, educativo e transparente (com protocolo de acompanhamento em duas vias), sem fricção de login e com coleta mínima de dados pessoais. |
| **Projeto Mãos de Ajudar (Operador)** | *Quando* cidadãos disponibilizam eletrônicos ou entregam equipamentos presencialmente, *quero* visualizar os cadastros, combinar a entrega, confirmar o recebimento físico e registrar o encaminhamento real, *para* organizar a triagem e comprovar o impacto ambiental e social sem perder registros. | Painel administrativo enxuto com controle rigoroso de status (separando intenção de recebimento físico), registro de entrada presencial, histórico imutável e contadores reais de impacto. |

---

## 3. Jornadas Principais

### 3.1. Jornada da Comunidade (Doador)
1. Acessa a **Página Inicial** e compreende o propósito do EcoRecicla/ECOENG, a atuação do Projeto Mãos de Ajudar e orientações sobre descarte/reaproveitamento.
2. Clica em **Cadastrar Equipamento** e preenche o formulário público de intenção de doação (sem login), aceitando o aviso de privacidade.
3. Recebe na tela a confirmação de que o registro é uma **intenção de doação sujeita a avaliação e contato caso a caso**, acompanhada de um **código de protocolo único** (ex.: `ECO-2026-8F4K2M9Q`).
4. A qualquer momento, acessa **Consultar Protocolo**, informa o código recebido e visualiza a situação atual do equipamento e o histórico público de atualizações (sem exposição de dados pessoais).
5. Combina a entrega/retirada caso a caso diretamente com o Projeto Mãos de Ajudar pelo contato informado.

### 3.2. Jornada da Organização Social (Projeto Mãos de Ajudar)
1. Acessa a **Área Administrativa** e autentica-se com sua conta individual de operador.
2. Visualiza o **resumo numérico** no topo (itens por status e total efetivamente recebido/destinado) e a **lista de equipamentos** com filtros por status, categoria e busca.
3. Abre os detalhes de um registro `Aguardando avaliação`, analisa a descrição e altera para `Em análise` ao iniciar contato com o doador para combinar a logística caso a caso.
4. Quando o equipamento é entregue fisicamente, confirma o recebimento alterando o status para `Recebido fisicamente` (ou cadastra diretamente um item entregue presencialmente sem cadastro prévio on-line).
5. Após triagem física, atualiza para `Aprovado para reaproveitamento` ou diretamente para `Encaminhado para reciclagem/descarte adequado`.
6. Ao concluir a destinação social ou ambiental, registra o status final (`Encaminhado para doação` ou `Encaminhado para reciclagem/descarte adequado`) com justificativa/resumo obrigatório do encaminhamento, ficando tudo preservado no histórico.

---

## 4. Máquina de Estados dos Equipamentos

A máquina de estados separa explicitamente **intenção de doação** (equipamento ainda com o doador) de **posse física confirmada** e **destinação final efetivamente concluída**.

```mermaid
stateDiagram-v2
    [*] --> AGUARDANDO_AVALIACAO : Cadastro público (Comunidade)
    [*] --> RECEBIDO : Recebimento presencial (Organização)

    AGUARDANDO_AVALIACAO --> EM_ANALISE : Iniciar análise / contato
    AGUARDANDO_AVALIACAO --> RECEBIDO : Confirmar entrega física direta
    AGUARDANDO_AVALIACAO --> CANCELADO : Desistência / recusa / duplicidade

    EM_ANALISE --> RECEBIDO : Confirmar recebimento físico
    EM_ANALISE --> CANCELADO : Sem resposta / desistência / inviável

    RECEBIDO --> APROVADO_REAPROVEITAMENTO : Apto para uso ou reparo
    RECEBIDO --> ENCAMINHADO_RECICLAGEM : Inviável — destinação ambiental confirmada

    APROVADO_REAPROVEITAMENTO --> ENCAMINHADO_DOACAO : Destinação social confirmada
    APROVADO_REAPROVEITAMENTO --> ENCAMINHADO_RECICLAGEM : Reparo inviável — reciclagem confirmada

    ENCAMINHADO_DOACAO --> [*]
    ENCAMINHADO_RECICLAGEM --> [*]
    CANCELADO --> [*]
```

| Código | Rótulo exibido | Fase real | Terminal? |
|---|---|---|---|
| `AGUARDANDO_AVALIACAO` | Aguardando avaliação | Intenção registrada (com o doador) | Não |
| `EM_ANALISE` | Em análise / contato | Triagem inicial e combinação de entrega | Não |
| `RECEBIDO` | Recebido fisicamente | Posse física confirmada pela organização | Não |
| `APROVADO_REAPROVEITAMENTO` | Aprovado para reaproveitamento | Apto a reutilização ou reparo | Não |
| `ENCAMINHADO_DOACAO` | Encaminhado para doação | Destinação social confirmada | Sim |
| `ENCAMINHADO_RECICLAGEM` | Encaminhado para reciclagem/descarte adequado | Destinação ambiental confirmada | Sim |
| `CANCELADO` | Cancelado / não concluído | Solicitação encerrada sem recebimento | Sim |

---

## 5. Requisitos Funcionais (RF)

| ID | Requisito Funcional | Prioridade | Rastreabilidade (RN / CA) |
|---|---|---|---|
| **RF-01** | **Página inicial pública e educativa:** apresentar o EcoRecicla como iniciativa aberta ligada ao ECOENG, explicar o problema do lixo eletrônico (ODS 4 e 12), detalhar como funciona o processo em etapas, identificar o Projeto Mãos de Ajudar como organização parceira e oferecer acessos diretos para "Cadastrar Equipamento" e "Consultar Protocolo". | Must-have | RN-14, CA-01 |
| **RF-02** | **Cadastro público de intenção de doação:** permitir que qualquer cidadão registre um equipamento sem login, preenchendo os campos obrigatórios definidos na RN-02 e aceitando o aviso de privacidade. | Must-have | RN-01, RN-02, RN-03, RN-10, RN-12, CA-02, CA-03 |
| **RF-03** | **Emissão de protocolo de acompanhamento:** ao concluir o cadastro público, exibir tela de confirmação deixando claro que se trata de uma intenção sujeita a avaliação e contato caso a caso, apresentando um código de protocolo único não sequencial com botão para copiar. | Must-have | RN-13, CA-02 |
| **RF-04** | **Consulta pública por código de protocolo (via do doador):** permitir consultar o status atual e a linha do tempo pública de um equipamento informando seu protocolo, sem expor dados pessoais do doador nem observações internas da organização. | Must-have | RN-11, RN-12, RN-13, CA-04 |
| **RF-05** | **Autenticação da organização social:** disponibilizar login com e-mail e senha para contas individuais de operadores do Projeto Mãos de Ajudar (perfil único administrativo), com encerramento de sessão (logout) e proteção de todas as rotas administrativas. | Must-have | RN-13, CA-05 |
| **RF-06** | **Listagem e filtros administrativos:** permitir ao operador consultar todos os equipamentos cadastrados com paginação, ordenação (mais recentes primeiro), filtro por status, filtro por categoria e busca por protocolo, marca/modelo ou nome do doador. | Must-have | RN-13, CA-06 |
| **RF-07** | **Resumo numérico operacional:** exibir no topo do painel administrativo contadores objetivos por grupo de status (aguardando avaliação, em análise, recebidos em triagem, encaminhados para doação, encaminhados para reciclagem e cancelados), diferenciando intenções de itens efetivamente recebidos/destinados. | Must-have | RN-05, RN-07, CA-06 |
| **RF-08** | **Detalhe do equipamento e histórico completo:** exibir todos os dados do equipamento, contato do doador, origem do registro (comunidade ou presencial) e a linha do tempo cronológica imutável de todas as movimentações (incluindo observações públicas e internas). | Must-have | RN-11, RN-13, CA-07 |
| **RF-09** | **Atualização de status e registro de encaminhamento:** permitir ao operador alterar o status do equipamento respeitando estritamente as transições válidas (RN-06), exigindo observação obrigatória ao cancelar ou registrar destinação final (RN-07), podendo informar separadamente observação interna e mensagem pública opcional para o protocolo. | Must-have | RN-04, RN-05, RN-06, RN-07, RN-08, RN-11, CA-08, CA-09 |
| **RF-10** | **Registro de equipamento recebido presencialmente:** permitir ao operador cadastrar no painel um equipamento entregue diretamente à organização sem cadastro prévio on-line, iniciando já no status `RECEBIDO` com origem `PRESENCIAL` e gerando protocolo caso queira repassar ao doador. | Must-have | RN-09, RN-11, CA-10 |
| **RF-11** | **Gestão inicial de acesso administrativo:** permitir provisionamento seguro de contas individuais de operadores via comando CLI administrativo, sem cadastro público de administradores. | Must-have | RN-13, CA-05 |

---

## 6. Regras de Negócio (RN)

| ID | Título | Descrição e Comportamento Esperado |
|---|---|---|
| **RN-01** | **Acesso público para doação** | Qualquer pessoa da comunidade pode cadastrar uma intenção de doação sem criar conta ou fazer login, reduzindo fricção de entrada. |
| **RN-02** | **Campos obrigatórios e opcionais do cadastro** | **Obrigatórios:** Nome do responsável; Meio de contato (pelo menos um válido: telefone/WhatsApp ou e-mail); Bairro/região; Tipo/categoria do equipamento (lista padronizada + opção "Outro"); Condição de funcionamento (`Funciona`, `Funciona parcialmente`, `Não liga / com defeito`, `Não sei informar`); Estado de conservação (`Bom`, `Regular`, `Ruim / avariado`); Descrição breve; Aceite explícito do aviso de uso dos dados para contato. **Opcionais:** Marca, Modelo e segundo meio de contato. **Proibido coletar no MVP:** CPF, RG, endereço residencial completo. |
| **RN-03** | **Prevenção de cadastros incompletos** | Todos os campos obrigatórios, formatos (e-mail/telefone), valores de domínio (categoria/condição/conservação) e tamanhos máximos devem ser validados tanto no front-end (feedback imediato) quanto no back-end (fonte definitiva da verdade). Entradas inválidas são rejeitadas com mensagens claras por campo. |
| **RN-04** | **Avaliação em duas etapas** | A avaliação ocorre em dois momentos distintos: (1) triagem preliminar das informações e contato para combinar entrega caso a caso (`EM_ANALISE`); (2) avaliação técnica real somente após o equipamento estar em posse da organização (`RECEBIDO`). |
| **RN-05** | **Estados válidos do equipamento** | Todo equipamento possui exatamente um dos 7 estados definidos na Seção 4. O estado inicial de cadastros públicos é sempre `AGUARDANDO_AVALIACAO` (nunca escolhível pelo doador). |
| **RN-06** | **Transições de status permitidas** | Somente são aceitas pelo servidor as transições: `AGUARDANDO_AVALIACAO` → `{EM_ANALISE, RECEBIDO, CANCELADO}`; `EM_ANALISE` → `{RECEBIDO, CANCELADO}`; `RECEBIDO` → `{APROVADO_REAPROVEITAMENTO, ENCAMINHADO_RECICLAGEM}`; `APROVADO_REAPROVEITAMENTO` → `{ENCAMINHADO_DOACAO, ENCAMINHADO_RECICLAGEM}`. Estados terminais (`ENCAMINHADO_DOACAO`, `ENCAMINHADO_RECICLAGEM`, `CANCELADO`) não aceitam novas transições. **Invariante crítica:** nenhum equipamento pode ser marcado como aprovado, doado ou reciclado sem ter sido confirmado como `RECEBIDO` fisicamente. |
| **RN-07** | **Confirmação explícita da destinação final** | O sistema nunca declara que um equipamento foi doado ou reciclado automaticamente. Para mover para `ENCAMINHADO_DOACAO`, `ENCAMINHADO_RECICLAGEM` ou `CANCELADO`, o operador deve confirmar a ação e preencher obrigatoriamente o campo de resumo/motivo do encaminhamento (mínimo de caracteres significativo), registrado com data/hora e autor. |
| **RN-08** | **Tratamento de equipamentos sem condição de reaproveitamento** | Itens recebidos fisicamente que não possam ser reaproveitados são movidos de `RECEBIDO` (ou de `APROVADO_REAPROVEITAMENTO`, caso o reparo falhe) para `ENCAMINHADO_RECICLAGEM` quando efetivamente encaminhados para reciclagem/descarte ambientalmente adequado. Itens não recebidos pela organização encerram-se em `CANCELADO` com motivo explícito. |
| **RN-09** | **Registro de recebimento físico** | O recebimento físico é formalizado de duas formas: (a) transição de um cadastro da comunidade para `RECEBIDO`, registrando data/hora do recebimento e operador; ou (b) cadastro interno pela organização para entregas presenciais sem registro prévio, gravando `origem = PRESENCIAL` e estado inicial `RECEBIDO` (com dados de doador opcionais se a entrega for anônima no local). |
| **RN-10** | **Prevenção de duplicidade de registros** | (1) A interface bloqueia envios simultâneos durante a submissão; (2) o back-end bloqueia reenvio idêntico em janela curta (ex.: 5 minutos para mesmo contato + categoria + descrição/modelo normalizados) retornando mensagem orientativa; (3) eventuais duplicidades reais identificadas depois são tratadas pela organização via transição para `CANCELADO` com motivo "Registro duplicado", preservando histórico. |
| **RN-11** | **Preservação imutável do histórico** | A criação e cada transição de status geram registro imutável em histórico contendo: status anterior, novo status, data/hora (UTC), autor (`Comunidade` ou identificação do operador), observação interna e observação pública opcional. Registros de equipamentos e histórico não são excluídos fisicamente no fluxo normal. |
| **RN-12** | **Coleta mínima e proteção de dados pessoais (LGPD)** | Coletar somente os dados estritamente necessários para identificar e contatar o doador (RN-02). Dados pessoais nunca são exibidos em rotas públicas, listagens abertas ou consulta por protocolo; seu acesso é restrito a operadores autenticados. |
| **RN-13** | **Controle de acesso e consulta em duas vias** | **Público:** lê página inicial, cria intenção de doação e consulta status via código de protocolo não sequencial (ex.: prefixo + código aleatório de alta entropia, impedindo enumeração), recebendo apenas dados não pessoais do item e histórico público. **Operador autenticado:** perfil administrativo único com conta individual; acessa e gerencia todos os registros e notas internas. |
| **RN-14** | **Identidade institucional aberta** | O EcoRecicla é apresentado como ferramenta aberta de extensão universitária do ECOENG sem vínculo de dono. Os dados exibidos da organização parceira (Projeto Mãos de Ajudar) devem ficar claros como organização operadora parceira, idealmente parametrizados por configuração. |

---

## 7. Requisitos Não Funcionais (RNF — ISO/IEC 25010) e Restrições

> *Rigor epistêmico:* Não foram inventados SLAs corporativos artificiais; metas numéricas de volume/latência ainda não medidas permanecem marcadas como `[A validar]`.

### 7.1. Restrições confirmadas (não negociáveis)
- **REST-01 (Escopo Enxuto):** Manter o MVP focado nas jornadas essenciais de doação, consulta pública e gestão operacional, priorizando entregas objetivas e sustentáveis.
- **REST-02 (Orçamento):** Custo operacional estritamente **R$ 0,00** (planos gratuitos com limitações verificadas e sem exigência de cobrança surpresa), mantendo viabilidade de continuidade após a entrega acadêmica.
- **REST-03 (Licenciamento e Institucional):** Código aberto (open source) e apresentado como iniciativa sem vínculo proprietário (ECOENG + parceria Projeto Mãos de Ajudar).
- **REST-04 (Simplicidade):** Arquitetura simples, poucos serviços externos, sem microsserviços, mensageria, CQRS ou abstrações prematuras.

### 7.2. Requisitos Não Funcionais (RNF)
- **RNF-01 — Segurança de Acesso e Credenciais (Security):** Todas as rotas administrativas devem exigir autenticação verificada no servidor; senhas armazenadas exclusivamente com hash forte e salgado (ex.: Argon2id ou bcrypt); sessão protegida com cookies `HttpOnly`, `Secure` (em produção) e `SameSite` ou mecanismo equivalente seguro; zero segredos no código-fonte ou repositório.
- **RNF-02 — Segurança de Entrada e Privacidade (Security / LGPD):** Proteção contra SQL Injection (consultas parametrizadas/ORM seguro), XSS (escape contextual), CSRF, *mass assignment* (DTOs/esquemas explícitos) e enumeração de protocolos (código aleatório não sequencial + rate limiting básico na consulta pública e no login). HTTPS obrigatório em produção.
- **RNF-03 — Usabilidade e Responsividade (Interaction Capability):** Interface responsiva (uso confortável em celular e desktop, já que doadores frequentemente acessam via smartphone), linguagem clara em português (PT-BR), sem jargão técnico para o doador, contemplando estados de carregamento, vazio, erro amigável e confirmação de sucesso, além de acessibilidade básica (HTML semântico, rótulos em formulários, contraste adequado e navegação por teclado).
- **RNF-04 — Confiabilidade e Integridade dos Dados (Reliability):** Transições de status e gravação do respectivo evento no histórico devem ocorrer de forma atômica (transação única), impedindo equipamento em estado inconsistente ou sem histórico. Tratamento padronizado de erros sem exposição de *stack trace* ao usuário.
- **RNF-05 — Manutenibilidade e Testabilidade (Maintainability):** Separação clara entre regras de negócio/domínio, camada de aplicação/API, persistência e interface. As regras críticas (validação de cadastro, máquina de estados, bloqueio de duplicidade imediata, privacidade da consulta por protocolo e proteção de rotas administrativas) devem ser cobertas por testes automatizados executáveis localmente.
- **RNF-06 — Portabilidade e Facilidade de Implantação (Flexibility):** Configuração integral via variáveis de ambiente (`.env.example` documentado), esquema de banco versionado por migrations e processo de deploy simples e reproduzível com documentação operacional clara para manutenção pós-disciplina.
- **RNF-07 — Desempenho Proporcional (Performance Efficiency):** Carregamento ágil em conexões móveis comuns e listagens administrativas sempre paginadas (limite padrão ex.: 20 itens por página), sem consultas ilimitadas. Volume esperado inicial: `[Baixo volume comunitário — a validar com Projeto Mãos de Ajudar após lançamento]`.

---

## 8. Escopo do MVP vs. Fora do MVP (Roadmap Futuro)

### 8.1. Dentro do MVP
- Página inicial pública educativa e institucional (ECOENG / Projeto Mãos de Ajudar / ODS 4, 12 e 17).
- Formulário público de cadastro de intenção de doação (sem login e sem upload de fotos) com geração de protocolo.
- Página pública de consulta de status e histórico público por código de protocolo (sem exposição de PII).
- Login administrativo individual (perfil único de operador).
- Painel administrativo com resumo numérico, listagem filtrável/paginada, visualização de detalhes, histórico imutável, atualização controlada de status com registro obrigatório de encaminhamento final e cadastro de equipamento recebido presencialmente.
- Testes automatizados das regras centrais e implantação em produção com HTTPS a custo R$ 0,00.

### 8.2. Fora do MVP (Documentado como melhorias futuras no relatório acadêmico)
- **Upload de fotografias do equipamento no cadastro** *(decisão PDR-003: deixar fora do MVP para simplificar a arquitetura inicial e a hospedagem gratuita, registrando como evolução prioritária)*.
- Notificações automáticas por e-mail ou WhatsApp a cada mudança de status.
- Conta/histórico pessoal de doador autenticado.
- Exportação de relatórios avançados (PDF/CSV) e dashboard analítico com gráficos temporais.
- Múltiplos níveis de permissão (RBAC) ou suporte multi-organização (SaaS).
- Mapa de pontos de coleta ou agendamento automatizado de rotas de retirada.
- Cadastro de beneficiários finais (pessoas que recebem os equipamentos doados).

---

## 9. Avaliação dos 4 Riscos de Produto (SVPG) e Métricas de Sucesso

### 9.1. Os 4 Grandes Riscos
| Risco | Principal ameaça no EcoRecicla | Mitigação no MVP |
|---|---|---|
| **Valor** | A comunidade não cadastrar ou o Projeto Mãos de Ajudar continuar usando só mensagens informais por achar o painel trabalhoso. | Formulário público rápido (sem login), protocolo útil ao doador e painel administrativo extremamente direto (poucos cliques para atualizar status + registro presencial). |
| **Usabilidade** | Doadores abandonarem o formulário no celular ou operadores confundirem os status. | Layout *mobile-first*, campos enxutos com opções claras e rótulos de status autoexplicativos com apenas as próximas transições permitidas exibidas na tela. |
| **Viabilidade Técnica** | Orçamento R$ 0,00 + eventual suspensão ou limites de planos gratuitos. | Escopo sem upload de imagens no MVP, arquitetura monolítica/integrada simples e seleção rigorosa de plataformas gratuitas estáveis (`ADR-0003`). |
| **Viabilidade de Negócio / Operacional** | Exposição indevida de dados pessoais (LGPD) ou falsa declaração de impacto ambiental/social. | Coleta mínima (sem CPF/endereço), consulta pública sem PII, e trava no domínio exigindo confirmação física (`RECEBIDO`) antes de qualquer destinação final. |

### 9.2. Métricas de Impacto (Anti-Vaidade)
- **Métrica Estrela-Guia (North Star Metric):** **Número de equipamentos efetivamente destinados de forma adequada por mês** (`ENCAMINHADO_DOACAO` + `ENCAMINHADO_RECICLAGEM` com recebimento físico previamente confirmado). *Evita métrica de vaidade baseada apenas em "intenções cadastradas".*
- **Indicadores de Entrada (Input Metrics):**
  - Taxa de conversão de intenção → recebimento físico (`RECEBIDO` / total de cadastros públicos).
  - Tempo médio entre cadastro e início de análise (`AGUARDANDO_AVALIACAO` → `EM_ANALISE`).
- **Métricas de Guarda-Corpo (Guardrails):**
  - Taxa de cancelamento por falta de contato/resposta (evita acúmulo de solicitações abandonadas).
  - Zero incidentes de exposição de dados pessoais em rotas públicas.
  - *Metas numéricas:* `[A definir após primeiro ciclo real de operação com o Projeto Mãos de Ajudar]`.

---

## 10. Critérios de Aceitação (CA)

| ID | Critério de Aceitação Verificável | Rastreabilidade |
|---|---|---|
| **CA-01** | Ao acessar a URL raiz sem autenticação, o visitante visualiza a apresentação do EcoRecicla/ECOENG (sem vínculo proprietário), o papel do Projeto Mãos de Ajudar, orientações educativas sobre lixo eletrônico e links claros para cadastrar equipamento e consultar protocolo. | RF-01, RN-14 |
| **CA-02** | Ao preencher todos os campos obrigatórios válidos e marcar ciência de privacidade no formulário público, o sistema persiste o equipamento com status `AGUARDANDO_AVALIACAO`, registra o evento inicial no histórico e exibe tela de confirmação com aviso de "intenção de doação" e código de protocolo único não sequencial. | RF-02, RF-03, RN-01, RN-02, RN-05, RN-11 |
| **CA-03** | Ao tentar enviar o formulário com campo obrigatório ausente, formato de contato inválido, aceite não marcado ou reenvio idêntico dentro da janela anti-duplicidade, o sistema recusa no front-end e no back-end sem criar registro duplicado e exibe feedback claro. | RF-02, RN-03, RN-10 |
| **CA-04** | Ao consultar um protocolo válido na área pública, o sistema retorna categoria, marca/modelo (se informados), status atual, data de registro e histórico público de status, sem retornar nome, telefone, e-mail, bairro ou observações internas. Para protocolo inexistente, retorna mensagem genérica de não encontrado. | RF-04, RN-12, RN-13 |
| **CA-05** | Qualquer tentativa de acessar rotas ou APIs administrativas sem sessão autenticada é bloqueada pelo servidor (HTTP 401/redirecionamento seguro). Operador com credenciais válidas consegue autenticar-se e encerrar sessão. | RF-05, RF-11, RN-13, RNF-01 |
| **CA-06** | No painel autenticado, o operador visualiza os contadores corretos por status e consegue filtrar a listagem paginada por status, categoria e termo de busca. | RF-06, RF-07, RNF-07 |
| **CA-07** | Ao abrir um equipamento no painel administrativo, o operador visualiza todos os dados informados (incluindo contato do doador), origem do registro e histórico cronológico completo de movimentações. | RF-08, RN-11 |
| **CA-08** | O operador consegue avançar o status seguindo as transições válidas (ex.: `AGUARDANDO_AVALIACAO` → `EM_ANALISE` → `RECEBIDO` → `APROVADO_REAPROVEITAMENTO` → `ENCAMINHADO_DOACAO`). Qualquer tentativa direta de transição inválida (ex.: `AGUARDANDO_AVALIACAO` → `ENCAMINHADO_DOACAO` ou alterar um status terminal) é rejeitada pelo servidor (HTTP 400/422). | RF-09, RN-05, RN-06, RNF-04 |
| **CA-09** | Ao mover para `ENCAMINHADO_DOACAO`, `ENCAMINHADO_RECICLAGEM` ou `CANCELADO`, o sistema exige resumo/motivo obrigatório e grava atomicamente o novo status e o evento no histórico com autor e timestamp. Se informada observação pública, ela passa a aparecer na consulta por protocolo; observação interna nunca aparece na consulta pública. | RF-09, RN-07, RN-08, RN-11, RN-13 |
| **CA-10** | O operador consegue registrar um equipamento recebido presencialmente sem cadastro prévio; o registro é criado com origem `PRESENCIAL`, status inicial `RECEBIDO`, protocolo gerado e histórico inicial correspondente. | RF-10, RN-09, RN-11 |
| **CA-11** | A interface funciona corretamente em viewports mobile e desktop sem quebra de layout e todas as regras críticas possuem testes automatizados passando. | RNF-03, RNF-05 |
