# RV Studio — Matriz de aceite independente
17/12/2026 | Coordenação: Márcio e ChatGPT | Engenharia: Claude Code
Referências: issues #10, #11, #12 e handover f0734fe00f536d417dab44ff11b28d769719a843.
Todos os testes abaixo começam como NOT_RUN. Registrar SHA, ambiente, comando, resultado e evidência. PASS exige execução observada; emulação não substitui dispositivo real.

| ID | Prioridade | Cenário | Critério de aceite |
|---|---|---|---|
| A01 | P0 | Criar, editar, salvar e reabrir | Documento e objetos preservados |
| A02 | P0 | Excluir apresentação com confirmação | Apenas documento selecionado removido; assets compartilhados preservados |
| A03 | P0 | Cancelar exclusão | Nenhuma alteração |
| A04 | P0 | RVDeck v2 exportar/importar em perfil limpo | Cenas, assets, hashes, notas, metadados e parâmetros preservados |
| A05 | P0 | Importar ZIP inválido | Erro explícito, nenhuma persistência parcial |
| A06 | P0 | Importar v1 | Compatibilidade sem perda silenciosa |
| A07 | P0 | Trocar usuário e simular falha de rede | Isolamento, recuperação sem sobrescrita silenciosa |
| A08 | P0 | Projetar em segunda janela | Notas e respostas privadas ausentes da saída |
| A09 | P1 | Editar com mouse/toque | Movimento, seleção, resize, camadas, undo/redo |
| A10 | P1 | Alternar 16:9/9:16 | Composição preservada por formato |
| A11 | P1 | Presenter teclado/HID | Avanço, retorno e revelação; não interceptar campos editáveis |
| A12 | P1 | Controle remoto | Sessão autorizada, reconexão, revogação; sem migração de produção |
| A13 | P1 | ECG Lab | FC sinusal didática 50–100 bpm, escalas e intervalos coerentes; revisão clínica separada |
| A14 | P1 | CardioLab | ECG, fases mecânicas, fonocardiograma e áudio sincronizados; revisão clínica separada |
| A15 | P1 | Gravação | Vídeo e áudio efetivos, sem notas privadas; pausa, retomada e recuperação |
| A16 | P1 | Quiz | Resposta oculta até revelação; sem exposição de dados pessoais |
| A17 | P1 | Dispositivos | Chrome, Safari, iPad, iPhone, Android, HDMI e passador; distinguir real/emulado |
| A18 | P0 | Build e segurança | Testes, TypeScript, lint, build e audit; divergências npm/pnpm explicadas |
| A19 | P2 | Homologação Hostinger | SHA servido confirmado, smoke tests e rollback documentado |

## Piloto didático independente
Tema: avaliação clínica inicial na insuficiência cardíaca. Roteiro original provisório, não representa transcrição de RV_IC_02_Avaliacao_Clinica_Inicial.html, que deve ser obtido antes da adaptação fiel.
1. Objetivos e apresentação sindrômica: dispneia, edema, fadiga.
2. História dirigida: início, evolução, ortopneia, fatores precipitantes.
3. Exame à beira do leito: pressão arterial, frequência, jugulares, ausculta, edema e perfusão.
4. Integração congestão/perfusão: diagrama interativo, sem inferir diagnóstico por sinal isolado.
5. Reavaliação e exercício: identificar dados faltantes e decidir próximos exames; sem dados reais de pacientes.
Cada cena deve ter notas privadas, fontes verificadas antes da publicação, texto editável e saída 16:9. Recursos ECG/Cardio somente após validação; fallback estático identificado.

## Gates
P0 aprovado antes de publicação candidata. P1 por função, sem alegar homologação física ou científica não realizada. Nenhum merge, deploy, migração ou limpeza de dados autorizado por este documento.
