# Pellum — transferência Work → Codex

## Estado atual — 01/12/2026

Esta seção substitui os avisos de 09/11 e 10/11 sobre branch de trabalho e hospedagem. As seções seguintes, a partir de "Registro histórico", preservam o estado de 09/11 e não descrevem a main atual.

- Repositório: https://github.com/joaoaquino-dev/pellum (público). Trabalhe a partir da `main`; não há PRs ou branches pendentes de merge.
- Referência: `main` em `e7561bc` (merge do PR #22, 30/11/2026), CI "Standalone CI" verde.
- Produção: frontend estático no Netlify (https://usepellum.netlify.app e /conheca/), configurado em `netlify.toml` (base `standalone`, saída `dist`). A Vercel foi descontinuada; o endereço antigo serve apenas aviso de mudança.
- Legado removido: o piloto Next/React, D1, Drizzle e worker saiu da árvore no commit `b5ff68d` (PR #19). Permanece apenas no histórico Git. `public/aura/` continua sendo fonte do build atual.
- Testes: `npm --prefix standalone test` executa 21 scripts (20 testes unitários de `tests/` e `security/assert-deployment.mjs`) depois do build. Os 31 testes PGlite/Playwright restantes só entram com `npm ci --prefix tests/clinical` ou `--all`.
- Módulo clínico (prontuário, mídia, documentos/assinaturas, modelos, retornos, busca e consumo de estoque) existe no código e nas migrations de 09–10/11, com `clinical-server/` e `api/clinical-media.mjs` desativados por padrão. Não é anunciado como recurso publicado; veja CLINICAL-OPERATIONS.md.

### Migração de acesso restrito à proprietária (30/11/2026)
Arquivo: `supabase/migrations/20261130103000_rbac_owner_and_history_retention.sql` (PR #19, ajustado em #20 e #21). O cabeçalho exige aplicar primeiro em staging e nunca automaticamente em produção. **Não há registro no repositório de que tenha sido aplicada em produção**; confirme no banco antes de assumir qualquer comportamento abaixo.

- `aura_private.can_access(p_clinic, p_owner)` passa a respeitar `p_owner`: com `true`, exige `aura_clinics.owner_id = identity().user_id`. A pendência "can_access ignora p_owner" fica resolvida por esta migration, quando aplicada.
- Somente a proprietária gerencia membros (`member`), consulta histórico (`history`), restaura (`restore`), vê a prévia e exclui a clínica (`delete_preview`/`delete_clinic`). `member`, `restore` e `delete_clinic` continuam exigindo AAL2 com fator MFA verificado.
- A lista de membros só é devolvida à proprietária. O payload da clínica inclui `owner_id` e `role` (`owner` ou o papel do vínculo, padrão `manager`); o frontend clínico usa `owner_id` para decidir quem libera acesso clínico.
- Leituras `get` e `history` deixam de usar `FOR UPDATE`; escritas continuam bloqueando a linha.
- Retenção: no máximo 100 snapshots por clínica em `aura_history`; `request_results` com mais de 7 dias são apagados a cada escrita do mesmo usuário.
- `EXECUTE` em `aura_private.rpc` permanece concedido a `authenticated` (correção do PR #21).

O mesmo PR corrigiu o arredondamento em centavos do repasse (`tests/calc-reimburse.mjs`) e melhorou a mensagem de acesso clínico negado.

## Registro histórico — 09/11/2026

Preparado em 09/11/2026, America/Sao_Paulo. Escopo exclusivo: documentação. O conteúdo abaixo é mantido como evidência daquele momento.

## Ponto de retomada (histórico, 09/11)
- Repositório privado: https://github.com/joaoaquino-dev/pellum
- Versão de produção identificada: 9d911fc86e0b7c3df109ce41274512c64997afe0, branch fix/whatsapp-contact.
- Branch documental: docs/codex-handoff-2026-11-09, derivada desse SHA.
- Destino do PR: fix/whatsapp-contact, para manter diff documental. Não fazer merge automático.
- Naquela data, main = 76ced1d62f5c830341ee87b6c288244550636425, piloto Aura/ChatGPT/D1. Isso foi superado: a main atual contém a aplicação independente.

## Estado observado (histórico, 09/11)
Vercel: último deployment consultado dpl_FvcFVCJetUXgAAVmnfYpEUxXzPiN, READY, target production, SHA 9d911fc.
Endereço de uso: https://usepellum.vercel.app/; apresentação: https://usepellum.vercel.app/conheca/.
O deploy anterior 11a3fd9 traz refinamentos mobile; 9d911fc altera os contatos para WhatsApp. A conversa Design confirma a publicação dessas duas etapas.
A consulta registra estado do provedor, sem testar login, navegação autenticada ou gravação nesta etapa.

Supabase pellum: iddiiisimjaquhxhskcn, ACTIVE_HEALTHY, us-east-1. Oito tabelas com RLS, três políticas SELECT públicas, helpers privados e RPCs de negócio. Zero buckets e zero Edge Functions nas listagens consultadas.
Não foram lidos usuários, licenças individuais, pacientes ou snapshots de produção.
A pasta local estava vazia e Git não estava no PATH; o repositório foi consultado e a branch/PR preparados pelo conector GitHub.

## O que já existe
Autenticação Supabase por e-mail, confirmação e recuperação; licença individual e administração com MFA; clínicas e vínculos; pacientes/contatos; agenda; procedimentos/precificação; equipe solo ou parceria; estoque e insumos; financeiro/despesas/parcelas/repasse; snapshots, histórico e exportações; onboarding e guia; apresentação pública, SEO e suporte via WhatsApp.
Arquitetura estática (public/aura + standalone), com PostgreSQL/RPC. O servidor Next/D1 que estava na main em 09/11 foi removido em 30/11.
Detalhes de fluxos, tabelas, RLS, autorização, cálculos e referências: [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).

## Pendências registradas
Tabela de 09/11, com o status atualizado em 01/12 onde houve mudança no repositório. Nenhuma pendência foi executada por esta atualização.
| Tema | Evidência e limite |
| --- | --- |
| Testes reais | Cadastro/confirmação/login/logout/reset, SMTP, MFA e dois dispositivos ainda precisam de validação completa. Relatórios existentes não comprovam entrega real de e-mail. |
| E-mail | Documento de 29/10 registra SMTP Brevo e templates ativados. Não repetir a afirmação antiga de que nunca foram configurados. Estado atual do painel/entrega não revalidado. |
| MFA | Desejo de MFA apenas admin não foi aplicado; proposta em docs/PROPOSED-admin-only-mfa.sql. account_active ainda exige AAL2 em conta com fator verificado. Há recusas históricas de revisão automática; não contornar por outra rota. |
| Papéis | **Atualizado 30/11:** a migration 20261130103000 faz can_access respeitar p_owner e restringe membros, histórico, restauração e exclusão à proprietária. Aplicação em produção não confirmada. Antes dela, can_access ignorava p_owner. |
| Migrações | Divergências de versão em patient_phone_validation e recoverable_procedure_catalog; detalhes no contexto. Não reaplicar, renomear ou reparar sem análise específica. Migrations clínicas (09–10/11), procedure_default_prices (25/11) e rbac_owner_and_history_retention (30/11) existem no repositório sem confirmação documentada de aplicação em produção. |
| Senhas vazadas/antiabuso | Auditoria anterior registra proteção desabilitada e avaliação incompleta. Configuração não consultada novamente; não afirmar que o alerta foi resolvido. |
| Backup | Recuperação externa/PITR, retenção e restauração isolada continuam sem comprovação recuperada. Histórico da aplicação não é backup de desastre. |
| UI/UX | Validação anterior usou Chrome e APIs simuladas. Falta fluxo real, Safari/iPhone físico e outras verificações descritas em UI-UX. Usuário apontou registro de estoque alto demais no celular; compactação discutida sem mudança comprovada. |
| Lint | Relatório de 04/11: 75 erros e 440 avisos, grande parte no legado Next removido em 30/11; não reexecutado. CI atual roda build, checagens de sintaxe e 21 scripts de teste. |
| Jurídico | Minutas em LEGAL-DRAFTS-REVIEW.md dependem de revisão humana e informações faltantes; não foram publicadas como páginas no histórico recuperado. |
| Escala/comercial | Agregado JSONB, limites e retenção, observabilidade, carga, cobrança e entitlements comerciais ainda demandam definição. Rascunho resource-limits não aplicado. |
| Legado | **Atualizado 30/11:** main alinhada à aplicação independente e código do piloto removido da árvore. Importação de dados D1 continua não comprovada. |

Prontuário, mídia clínica, documentos/assinaturas, modelos, retornos e busca foram implementados em código a partir de 09/11 (veja os documentos CLINICAL-*.md), mas não são anunciados como publicados. O conteúdo jurídico discutido não foi revalidado e não é especificação aprovada.

## Evidência histórica e validação desta entrega
Relatórios existentes registram 40 asserções SQL na revisão de produção, outras suítes transacionais e 11 testes JavaScript. A etapa de UI descreve sete áreas em seis larguras com dados fictícios e API simulada. Não transformar esses resultados em afirmação de teste real end-to-end.
Nesta transferência: leitura de código/documentos, histórico acessível, metadados GitHub/Vercel e consultas SELECT em catálogos PostgreSQL. Verificação do diff para limitar alterações aos quatro arquivos de documentação.
Sem execução de build/testes da aplicação, migrations, escrita no banco, alteração de configuração, variáveis, secrets, identidade ou acionamento de deploy.

## Lacunas de recuperação
- Histórico completo do Work, mensagens truncadas, memórias não expostas e anexos visuais não foram recuperados integralmente.
- Não foi obtido um checkout local completo nem acesso aos dados antigos D1.
- Não foram verificados configuração Auth/SMTP atual, entrega real, plano/PITR/backup, provedor de cobrança ou logs completos.
- Não foi comparado todo o corpo SQL remoto às migrations; apenas inventário, RLS, grants e funções essenciais selecionadas.
- A relação do deploy com o SHA é confirmada por metadados, sem comparação byte a byte do artefato nesta etapa.
- Não foi estabelecido se cada PR histórico foi incorporado à main; a divergência observada já impede assumir isso.
Essas lacunas não devem ser preenchidas por suposição.

## Como continuar
1. Fazer checkout da `main` e criar uma branch para o trabalho.
2. Ler AGENTS.md, este documento, PROJECT_CONTEXT.md e ENVIRONMENT_SETUP.md.
3. Instalar, compilar e testar com os comandos do README (`npm ci --prefix standalone --workspaces=false`, build, check e test).
4. Antes de qualquer trabalho de banco, confirmar no projeto Supabase quais migrations estão aplicadas, em especial 20261130103000. Não aplicar migrations em produção sem autorização explícita.
5. Aguardar o pedido do proprietário. Este documento não autoriza resolver as pendências listadas.
