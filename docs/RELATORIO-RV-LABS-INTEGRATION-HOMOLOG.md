# RV Labs Integration — relatório de homologação

**Data:** 17/12/2026
**Repositório:** `marcioeliziario/racioc-nio-vivo-studio-hzp31hrfc`
**Branch autorizada:** `claude/rv-labs-integration-homolog`
**Baseline remoto:** `f20ea73ebbb4cca518312fed624b924a7a7296b2`

## Ancestralidade e integração

Studio 1C (`49cfbb258644c470475cbb533b17696374fe74c6`) é ancestral do alvo. As branches ECG (`27c21db07a5d234682b61b6467f085c90f294cb4`), CardioLab (`02d5f73593a8f76bdb378234bcd5729b1f0803ff`) e contrato (`5768e05ac8efaefddae36ac275b3e03957d538c2`) divergiam do mesmo Studio 1C e não eram ancestrais do branch alvo. Seus commits foram cherry-picked uma única vez, sem alterações às branches-fontes.

Commits no branch autorizado:

- `b14aeaf` — ECG Lab.
- `640ca3d` — CardioLab.
- `aa6d46b` — contrato interativo v1.
- `8fa3d44` — renderização interativa em apresentações, validação RVDeck, piloto RV Labs, edição e testes.
- `d2d36dc` — isolamento do proprietário do coordenador de áudio.

## Entregue

- Campo `interactiveResource` opcional em `EducationalObject`, mantendo documentos antigos compatíveis.
- Validação de versão, tipo, aspecto, marcador educacional e proveniência na importação da apresentação e no RVDeck; limite de 64 KiB para descriptor.
- Renderização de recursos sintéticos no editor, leitura vertical, apresentação e projeção. Estado de parâmetros atualizado no documento e serializável.
- Controles para inserir ECG/CardioLab, selecionar, duplicar e reordenar objetos; cópia gera novos IDs e clona o estado.
- Deck piloto de cinco cenas: ECG sinusal, FA, bloqueio AV, ausculta sintética e sopro sintético de EAo; perguntas aparecem por etapa. Todos os objetos ficam em revisão e trazem aviso de simulação.
- Coordenador client-side com exclusividade para ativação do modo sonoro/animado entre recursos Cardio.
- Documentação dos laboratórios e deste relatório.

## Testes e build

Na branch autorizada, HEAD local `d2d36dc`:

- `pnpm test`: **103 testes passaram em 21 arquivos**.
- `pnpm exec tsc --noEmit -p tsconfig.app.json`: **PASS**.
- `pnpm lint`: **PASS**, com warnings existentes em dependências/arquivos de Studio.
- `pnpm run build`: **PASS**; o bundle supera 500 kB e o build reporta imports dinâmicos ineficazes já presentes.
- `pnpm audit --audit-level high`: **nenhuma vulnerabilidade conhecida**.

## Não homologado / limitações

- Os cards renderizam conteúdo SVG no DOM. O Studio Recorder atual captura os canvases do Estúdio; não foi demonstrado nem conectado aqui que esses SVGs sejam capturados em vídeo pelo MediaRecorder.
- Cardio usa síntese matemática visual. Não há áudio gravado; o controle visual de áudio coordena estado/exclusividade, sem criar som audível. Logo, não há prova de captura áudio/vídeo sincronizada.
- Estado persiste no documento local de apresentação/RVDeck, não foi criado schema PocketBase, reconexão nem resolução de conflito.
- Não há edição UI de coordenadas/tamanho dos cards interativos além do sistema de layout genérico do objeto; os formatos do descriptor são salvos por recurso e não houve verificação browser real de 16:9/9:16.
- Controle remoto existente transporta comandos de apresentação, não estado dos parâmetros dos simuladores.
- `Heart_Sounds.rar`, `Heart_Sounds(1).zip`, `Simulador de ECG.exe` e relatório HTML não foram encontrados em locais autorizados. Nenhum foi executado ou publicado.
- Revisão clínica, licenças, testes reais em desktop/tablet/mobile, Bluetooth/USB, PocketBase remoto, áudio real, MediaRecorder com laboratório e E2E de projeção permanecem **BLOCKED/NOT_RUN**.
- A homologação Hostinger não foi atualizada nem publicada nesta tarefa. O relatório prévio da branch Codex `codex/studio-hostinger-homolog-20261216` documenta outro SHA e não valida este candidato. É necessário novo build/deploy de homologação numa etapa autorizada; produção não foi tocada.

## Segurança e estado externo

Sem merge, deploy, mudanças DNS, PocketBase de produção ou publicação de materiais proprietários. A issue #11 e o handoff pedem registro remoto; as proteções do ambiente bloquearam a publicação de comentários e PR draft nesta execução. O relatório local e a branch remota são os artefatos de evidência.
