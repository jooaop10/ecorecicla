# Política de Segurança — EcoRecicla

O **EcoRecicla** é um projeto de código aberto vinculado à extensão universitária (**ECOENG**). Valorizamos a privacidade dos doadores (LGPD) e a integridade das operações da organização social parceira.

## Versões Suportadas

Mantemos correções de segurança na branch principal (`main`) do repositório.

## Como Reportar uma Vulnerabilidade

**Por favor, não abra uma Issue pública** para relatar falhas de segurança ativas ou potencial exposição de dados pessoais.

Em vez disso:
1. Utilize o recurso **Private Vulnerability Reporting** (Security Advisories) do GitHub, quando habilitado no repositório; ou
2. Entre em contato diretamente com os mantenedores do repositório informando:
   - Descrição objetiva do problema e componente afetado;
   - Passos mínimos para reprodução em ambiente local ou de teste;
   - Impacto estimado (especialmente se envolver exposição de PII, quebra de autenticação ou bypass de máquina de estados).

Não realize testes destrutivos, ataques de negação de serviço ou tentativas de acesso a dados reais em instâncias de produção.

## Garantias de Segurança Projetadas no Sistema

- **Privacidade (LGPD):** coleta mínima de dados pessoais (sem CPF, RG ou endereço completo) e consulta pública por protocolo com projeção estrita sem PII nem observações internas.
- **Autenticação administrativa:** contas individuais provisionadas apenas via CLI, senhas com hash salgado `scrypt` (`timingSafeEqual`), sessões opacas armazenadas via hash SHA-256 em cookies `HttpOnly`, `Secure` (produção) e `SameSite=Lax`, validação de origem anti-CSRF, rate limiting e bloqueio temporário por tentativas falhas.
- **Integridade de domínio:** máquina de estados validada no servidor com transações SQL atômicas e histórico imutável.
- **Gestão de segredos:** nenhuma credencial ou arquivo `.env*` (exceto `.env.example`) deve ser versionado no repositório.
