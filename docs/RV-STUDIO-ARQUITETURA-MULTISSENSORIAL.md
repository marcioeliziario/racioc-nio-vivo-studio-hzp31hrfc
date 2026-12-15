# Raciocínio Vivo Studio — arquitetura de produto

Status: especificação proposta, não homologada. Preservar editor, gravador e dados existentes. Não publicar ou alterar infraestrutura sem aprovação.

## Princípios
Paciente no centro; contexto antes do mecanismo; integração sensorial, emocional, cognitiva e científica; revisão humana; acessibilidade; não substituir exame real. Casos fictícios ou materiais devidamente autorizados. Modelos qualitativos identificados; simulações quantitativas exigem validação e fontes.

## Módulos
RV Slides: autoria visual e código, importação/exportação, documento canônico versionado, edição sem perda, revelação.
RV Design: tema raciocinio-vivo, 16:9, #F4EFE5 #527866 #344E43 #B47B65 #7297B4 #B5A17B; títulos serifados, corpo sans; contraste, fontes licenciadas.
RV Motion: imagens originais, vídeo, SVG seguro, Canvas, modelos GLB, animações humanas, clínicas, anatômicas, moleculares, fisiopatológicas, cognitivas e emocionais. Comandos declarativos, pausa/repetição, movimento reduzido. Não executar código importado.
RV Sensory: áudio clínico, voz, ambiente, legendas e transcrições; tato representado por deformação e interação; olfato/paladar por descrição; propriocepção e interocepção representadas. Não alegar reprodução física de sentidos.
RV Interaction: parâmetros conceituais, perguntas, exploração, palpação representada, feedback.
RV Timeline: trilhas de mídia, animação, áudio, revelação, perguntas; relógio único, gatilhos manuais e temporais.
RV Library: ativos versionados, autoria, licença, origem, revisão, hash e metadados.
RV Presenter: janela pública independente, 16:9, fullscreen, HDMI/TV/monitor, notas privadas, próximo slide, cronômetro, teclado e controle remoto autorizado. Sincronizar estado em vez de clonar DOM para recursos dinâmicos.
RV Live: sessão por QR/código, navegador móvel sem instalação, votação simultânea, controle de abertura/fechamento/revelação pelo professor.
RV Analytics: contagem, participação, distribuição, rodadas antes/depois, confiança e tempo; denominadores explícitos; exportação agregada; não confundir acerto com competência clínica.
RV Recorder: integrar gravador existente, composição de slides/mídia e câmera, áudio, preservar gravações locais e recuperação.
RV Club: distribuição e acesso por licença, integração futura autorizada; não alterar Club neste ciclo.

## Contratos
Documento canônico atual JSON v1 permanece compatível. Propor v2 com tema, layout, proporção, cenas, objetos, assets, timeline, interação, revisão, referências e notas privadas. Migração explícita e reversível; validação estrita, IDs únicos, limites de tamanho, rejeição de campos não suportados. YAML .rvslides como sintaxe de autoria futura usando parser seguro; sem tags executáveis. .rvdeck como pacote portátil com manifesto, hashes, assets e referências; impedir path traversal e zip bombs. Sem URLs arbitrárias executadas, HTML ou JS importados. Ativos locais em IndexedDB/armazenamento adequado, não grandes blobs em localStorage.

## Live
Proposta de entidades: session, participant, question, round, response, event. Estados: lobby, open, closed, revealed, ended. Identidade anônima por token de sessão (não prometer anonimato absoluto); professor autenticado, autorização por sessão, tokens distintos de controle e participação. QR com URL de entrada real. Uma resposta por participante/pergunta/rodada; idempotência, reconexão, snapshot e sequência de eventos. Resposta correta e notas nunca enviadas ao cliente aluno antes da revelação. Resultados ocultos por padrão; agregados publicados apenas sob comando. WebSocket ou SSE + POST após avaliação técnica. Limites, expiração, proteção contra abuso, logs sem dados sensíveis, retenção configurável, LGPD. Sem identificação obrigatória no modo anônimo. Respostas abertas moderadas antes de projeção. Questões: escolha única/múltipla, texto, confiança, ordenação, marcação de imagem, áudio, caso progressivo. Primeiro MVP apenas escolha única e duas rodadas.
Offline: apresentação e ativos baixados funcionam sem internet após implementação; Live requer conectividade com servidor, rede local como evolução separada.

## Piloto
Insuficiência cardíaca: congestão e perfusão. Sete cenas: encontro fictício, respiração, ausculta, edema, congestão pulmonar, contração miocárdica, integração. Revisão clínica antes de uso. Sons reais licenciados ou sintéticos explicitamente rotulados. Imagens geradas não tratadas como documentação clínica.

## Fases e critérios
1. Baseline: verificar CI, preservar dados, corrigir isolamento local por usuário e validar importação JSON já adicionada.
2. Autoria: tema, layouts, editor código/visual, schema, YAML e roundtrip; teste importação inválida sem perda.
3. Mídia e motion: imagem, áudio, vídeo, SVG declarativo, edema interativo; testes de acessibilidade e sincronização.
4. Presenter: duas telas, fullscreen, notas privadas, controle, offline; testes reais Mac/Chrome/Safari/HDMI e ausência de vazamento de notas.
5. Live: backend isolado, QR, duas rodadas, resultados controlados; teste concorrente com 50 clientes simulados como alvo inicial, reconexão, votos duplicados, isolamento entre sessões, segredo da resposta.
6. Recorder e Club: integrar sem regressão; teste gravação, recuperação, exportação, acesso autorizado.
7. Homologação: ambiente privado Hostinger, casos fictícios, revisão científica, segurança, performance, backup e restauração; aprovação explícita antes de merge/deploy.

## Infraestrutura
GitHub fonte de verdade; branch isolada; Hostinger alvo de homologação, VPS candidata para serviço Live após medir recursos e revisar arquitetura. Não contratar serviços, instalar containers, mudar DNS, banco ou credenciais sem autorização. Preservar Skip Cloud e gravador. IA independente de provedor. CI sem deploy automático nesta branch.

## Estado atual
Editor JSON local e projeção inicial existentes; importação por colagem JSON commit 5fc7846fc718553cde2c042d12cec89d91116729 ainda precisa de CI e teste visual. YAML, mídia multissensorial, timeline, Live, analytics, offline e integração completa de gravação são propostas, não funcionalidades entregues. A arquitetura acima não constitui homologação.
