# 🔄 Handoff entre IAs (Claude ⇄ Gemini/Antigravity ⇄ Codex)
Entradas mais recentes no topo. Formato: `### AAAA-MM-DD HH:MM — [IA]` → Feito / Arquivos / Próximo passo

### 2026-12-07 13:20 — Antigravity (Gemini)
- **Feito:** Alinhada a aba "Como usar" (`#ajuda`) e o FAQ com a simulação de sublocação de clínica por hora (passo 6 e nova pergunta no FAQ explicando sobra estimada, preço por objetivo e lançamento em Despesas).
- **Arquivos:** standalone/src/runtime-guide.js, tests/runtime-guide.mjs, HANDOFF.md
- **Próximo passo:** —

### 2026-12-07 13:18 — Antigravity (Gemini)
- **Feito:** Adicionada seção recolhível "Sublocação de clínica" (valor por hora, quantidade de horas e responsável em parceria) na tela de precificação/simulação, integrada à sobra estimada em tempo real e ao cálculo de preço por objetivo de lucro, preservando a paridade de `calc()` e do schema `assert_state` no Supabase.
- **Arquivos:** standalone/src/batch-records.js, standalone/src/runtime-team.js, tests/batch-records.mjs, HANDOFF.md
- **Próximo passo:** —

### 2026-12-07 13:15 — Antigravity (Gemini)
- **Feito:** O card "Por onde começar?" da Visão geral passou a aparecer somente no primeiro acesso (clínica sem atividade e guia ainda não dispensado), com botão "Ocultar da tela inicial" persistido por clínica (`pellum-start-<clinicId>`). Adicionada seção de Dúvidas frequentes (FAQ) em acordeão `<details>` na aba "Como usar" (`#ajuda`), junto ao resumo "Por onde começar?" e aos 7 passos. Criado teste unitário `tests/runtime-guide.mjs` incluído na suíte padrão.
- **Arquivos:** `public/aura/app.js`, `standalone/src/runtime-guide.js`, `public/aura/style.css`, `tests/runtime-guide.mjs`, `scripts/test-standalone.mjs`, `HANDOFF.md`
- **Próximo passo:** Revisar localmente ou abrir PR para `main` quando o João quiser publicar no Netlify.

### 2026-12-01 15:30 — Claude
- **Feito:** CLAUDE.md e GEMINI.md passam a ler só as 3 primeiras entradas do HANDOFF.md (economia de tokens). Removida a seção obsoleta "Limite desta transferência" do AGENTS.md. Nenhum código alterado.
- **Arquivos:** CLAUDE.md, GEMINI.md, HANDOFF.md, AGENTS.md
- **Próximo passo:** —

### 2026-12-01 12:40 — Claude
- **Feito:** Configurado protocolo multi-IA (AGENTS.md, CLAUDE.md, GEMINI.md, HANDOFF.md). Nenhum código alterado.
- **Próximo passo:** —
