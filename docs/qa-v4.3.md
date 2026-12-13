# QA 4.3.0 — editor em 4 abas

Veredito: APROVADO (sem defeitos bloqueantes).

- `npm test`: 213 testes, 213 passam, 0 falham (inclui v43.test.js). loadtest não rodado (sem mudança de servidor).
- Regressão (diff vs 4274b06): nenhum id/data-k/data-s removido de editor.html; nenhuma função de editor.js removida. Autosave (1,2 s), Ctrl+S, Pré-visualizar, temas, bloqueio de contraste e "Usar cor sugerida" continuam ligados.
- Navegador (1280 e 360 px, servidor local porta 3457): setas/Home/End com volta circular; status ✓/⚠ N muda ao completar/adicionar pergunta e ao gerar contraste 1,1:1 (Aparência ⚠ 1 -> ✓ com "Usar cor sugerida"); Alt+↑ reordena e mantém foco/seleção; Aparência com 5 temas, abas Fundo/Logo/Texto, "Mais opções" (escurecer/clarear), prévia nos 3 estados; quiz 4.2 aberto e salvo sem perder título, mensagens, settings (incl. showQuestionOnPhone=false) e perguntas; "Iniciar sessão" abriu a sala. 360 px: sem rolagem horizontal, abas 2x2, "Ver prévia" recolhível.
- Observações (baixas): o botão "Iniciar sessão" só habilita após o autosave (~1,2 s) depois de resolver a última pendência; quiz novo mostra "Perguntas ⚠ 3" por já nascer com uma pergunta em branco (herdado da 4.2).
