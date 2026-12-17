# RV Recording Workspace — etapa 1
Data: 2026-12-16.
Base: codex/rv-presenter-stage, 98b6cd4380d37153c2a9dddfe83255179f558081.

Referência funcional: manual público do KStudio (https://kstudiomembros.omarco.digital/ajuda/). Implementação própria do RV Studio, não cópia de interface ou código proprietário.

- Seleção horizontal, vertical ou dupla, com lista congelada por tomada.
- Finalização e recuperação continuam usando recordingFlow e IndexedDB.
- Modo gravação amplia o palco, reposiciona os painéis sem desmontar os canvases.
- Controles rápidos de navegação de slides e quatro modelos existentes do RV.
- Cancelamento da contagem regressiva e proteção contra início duplicado.
- Bloqueio de alterações de formato e qualidade durante início/gravação/finalização.
- Configuração de formato é da sessão; padrão permanece duplo. Aplicar um modelo atualiza ambos os quadros do projeto, como a ação de aplicar modelo já existente.

QA local em árvore reconstruída a partir do commit main e dos arquivos alterados da base: TypeScript PASS; build Vite PASS; testes de gravação 28/28 PASS; suíte ampla 78/79 PASS. Falha reproduzida também sem alterações do Estudio: teste de leitura vertical em tests/presentations.test.tsx, anterior à etapa. Não liberar a branch para publicação até resolver a regressão e ensaiar captura e exportação em navegador real.

Próximos incrementos: biblioteca de cenas persistente por projeto com fontes independentes, mixer avançado, enquadramento e transições, controle remoto das cenas, anotação no tablet, teleprompter avançado, monitoramento de desempenho, live e possível câmera virtual desktop. Nenhum deploy ou mudança de banco nesta etapa.
