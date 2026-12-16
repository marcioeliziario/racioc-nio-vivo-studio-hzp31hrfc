# RV Presenter universal | candidata isolada

Base: RV Canvas / Mobile, PR 7, SHA b287139e002c577ff54d0a64aeb342110700c143.
Escopo: controle de apresentações locais RVDeck em um computador que projeta a aula.

## Como usar após homologação
1. No computador, abra uma apresentação, selecione **Apresentar** e **Conectar celular/tablet**.
2. Gere o código. No iPad, iPhone ou Android, abra `/controle-apresentacao` com a mesma conta do Studio, ou escaneie o QR. Se não estiver autenticado, entre e retome o fluxo.
3. Solicite a conexão e confirme o dispositivo no computador. O código expira em 5 minutos; a sessão aprovada dura até 2 horas.
4. O controle mostra número do slide e etapa de revelação, com botões para anterior, avançar/revelar, revelar etapa, próximo slide, ocultar/mostrar projeção e encerrar.
5. Conecte o passador Bluetooth ou dongle/cabo USB ao **computador**, conforme o sistema operacional. O Studio suporta dispositivos que emulam teclado HID. PageDown/ArrowRight avançam respeitando as revelações; PageUp/ArrowLeft voltam; Enter revela; Escape/B ocultam (Escape sai da tela limpa quando ativa). O modo Configurar passador captura e associa uma tecla a uma ação, sem avançar o conteúdo durante o teste. Clique no slide para manter o foco. Teclas repetidas, digitação em campos e atalhos com modificadores são ignorados.
6. Encerrar no computador ou no celular revoga o acesso. Sair da apresentação também revoga; se a rede cair, o controle perde disponibilidade pelo heartbeat e a sessão expira. Após recarregar a página, gere novo código.

## Arquitetura e decisões
- Route nova `/controle-apresentacao` separada do legado `/controle` de gravação. O QR usa fragmento local para não enviar a chave ao servidor HTTP. A chave é temporária e não autentica o usuário.
- Migration 0009 cria somente `rv_presenter_sessions` e `rv_presenter_commands`. Regras exigem o mesmo proprietário autenticado da sessão; outra conta não lista, lê, altera nem controla. Dentro da mesma conta, ambos os navegadores são considerados confiáveis (não é RBAC entre duas pessoas).
- Estado transmitido contém exclusivamente índice/total do slide, etapa/total de revelações e flag de ocultação. Sem título, notas, imagens, áudio, dados de pacientes ou RVDeck.
- O computador consome apenas comandos do dispositivo explicitamente aprovado e da sessão atual. Identificador único no servidor; confirmação e deduplicação em memória; recarregar não retoma sessão antiga. Comandos com idade superior a 12 segundos são descartados. Heartbeat a cada 5 segundos; após 20 segundos sem atualização, o celular bloqueia comandos. Atualizações via assinaturas PocketBase com reconciliação periódica de aproximadamente 1 segundo; sem garantia de latência em rede real.
- Controle físico HID não usa rede nem APIs WebUSB/WebBluetooth. Dispositivos proprietários que não emulam teclado não foram implementados. Não é espelhamento da tela do telefone e não requer app de loja.
- O legado de controle de gravação não foi migrado nem recebeu hardening nesta etapa.
- Rollback do front-end pelo Git. Rollback 0009 bloqueia acesso às duas novas coleções sem apagar dados e permite reexecutar a migration. Não houve alteração da hospedagem, DNS, dados existentes ou PocketBase remoto. Retenção/limpeza server-side de sessões e comandos expirados ainda deve ser definida antes de escala comercial.

## Validação 16/12/2026
- Node 24, instalação anterior do lockfile preservada; TypeScript da aplicação, Vite build, lint (avisos preexistentes), **73 testes em 12 arquivos**.
- PocketBase 0.26.6 oficial, ZIP Linux amd64 com SHA-256 verificado contra checksums da release; banco novo isolado em loopback. Executadas as migrations 0001–0009; teste API com duas contas fictícias, navegador adicional na conta do professor e requisições anônimas.
- 17 cenários de negação: leitura anônima/de outra conta, atualização cruzada, troca do dono, comando sem solicitação/aprovação, dispositivo errado, comando forjado/anônimo, leitura cruzada, nonce repetido, alteração do comando, pareamento tardio, troca de dispositivo, extensão indevida, revogação e expiração. Fluxo legítimo e confirmação passaram.
- Rollback 0009 e reapply em uma base de teste: regras bloqueadas/restauradas; 4 sessões e 6 comandos preservados.
- Chromium real headless, perfis emulados **iPhone 13, Pixel 7 e iPad Pro 11**, contas fictícias e duas janelas: QR decodificado e aberto, retorno após login, aprovação, navegação/revelação/ocultação na projeção, código numérico Android/iPad, desconexão dos dois lados, tecla PageDown/PageUp com foco na janela de projeção, configuração F9. Sem erros JavaScript não tratados.
- NOT_RUN: Safari/WebKit real, iPhone/iPad/Android físicos, passadores USB/Bluetooth físicos, HDMI e comportamento em bloqueio de tela/redes instáveis reais. CI remota: verificar no SHA candidato; workflow antigo não cobre esta branch.

## Reproduzir em ambiente descartável
Com PocketBase 0.26.6 e dependências já instaladas, executar (apenas local):
```sh
pocketbase migrate up --dir=/tmp/rv-presenter-isolado --migrationsDir=./pocketbase/migrations
pocketbase serve --http=127.0.0.1:8099 --dir=/tmp/rv-presenter-isolado --migrationsDir=./pocketbase/migrations
# outro terminal
node scripts/qa-presenter-local.mjs
VITE_POCKETBASE_URL=http://127.0.0.1:8099 pnpm exec vite --mode production --host 127.0.0.1 --port 4176
```
Para navegador, usar Python Playwright e Chromium instalados; instalar `jsqr` e `pngjs` fora do projeto e apontar NODE_PATH para os node_modules desse diretório temporário. Opcionalmente definir RV_QA_CHROMIUM para o binário e RV_QA_SCREENSHOTS para uma pasta já criada.
```sh
NODE_PATH=/tmp/rv-qr-decode/node_modules python scripts/qa-presenter-browser.py
```
Ambos os scripts limitam URLs a loopback e criam registros de QA; nunca apontar para uma base real. Os resultados locais não substituem homologação física ou CI remota.

**Gate:** GO candidata local, NO-GO publicação até ensaio e aprovação de migration no destino autorizado, backup e rollback, validação física e smoke pós-deploy.

## Gate de publicação

A partir de `rv-presenter-universal-homolog-01`, o controle entre dispositivos é desabilitado por padrão. A rota direta e o pareamento ficam bloqueados sem chamadas às novas coleções. Após aplicar e testar a migration 0009 com backup, rollback e validação no banco de destino, definir `VITE_RV_PRESENTER_REMOTE_ENABLED=true` na compilação e reimplantar. O Canvas, o modo leitura, o projetor e os passadores HID mantêm funcionamento independente. Para executar o QA remoto local, iniciar o Vite com essa variável em true, usando apenas um PocketBase descartável de loopback.
