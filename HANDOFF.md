# 🔄 Handoff entre IAs (Claude ⇄ Gemini/Antigravity ⇄ Codex)
Entradas mais recentes no topo. Formato: `### AAAA-MM-DD HH:MM — [IA]` → Feito / Arquivos / Próximo passo

### 2026-12-07 13:15 — Antigravity (Gemini)
- **Feito:** Adicionada seção recolhível "Sublocação de clínica" (valor por hora, quantidade de horas e responsável em parceria) na tela de precificação/simulação, integrada à sobra estimada em tempo real e ao cálculo de preço por objetivo de lucro, preservando a paridade de `calc()` e do schema `assert_state` no Supabase.
- **Arquivos:** standalone/src/batch-records.js, standalone/src/runtime-team.js, tests/batch-records.mjs, HANDOFF.md
- **Próximo passo:** —

### 2026-12-01 15:30 — Claude
- **Feito:** CLAUDE.md e GEMINI.md passam a ler só as 3 primeiras entradas do HANDOFF.md (economia de tokens). Removida a seção obsoleta "Limite desta transferência" do AGENTS.md. Nenhum código alterado.
- **Arquivos:** CLAUDE.md, GEMINI.md, HANDOFF.md, AGENTS.md
- **Próximo passo:** —

### 2026-12-01 12:40 — Claude
- **Feito:** Configurado protocolo multi-IA (AGENTS.md, CLAUDE.md, GEMINI.md, HANDOFF.md). Nenhum código alterado.
- **Próximo passo:** —
