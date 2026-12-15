# Homologação RV Studio

## Baseline automatizado

Na branch integrada, o último ciclo P1.2 registrou 53 testes passando, TypeScript, build, lint e auditoria de produção aprovados. O GitHub Actions passou no SHA `ab4292d7a79e71f8d34a54788d1d0f74c77585b0`.

## Homologação manual necessária

- Acessar o ambiente privado Hostinger com conta autorizada.
- Criar, editar, salvar, fechar e reabrir apresentação.
- Importar e exportar RVDeck com imagem e áudio fictícios/autorizados.
- Projetar em janela externa sem notas privadas.
- Testar Chrome, Safari, macOS e monitor externo.
- Gravar com câmera/microfone, pausar, finalizar e recuperar takes.
- Simular fechamento inesperado e ausência de conexão.

## Critério de decisão

PASS exige evidência observável do fluxo e do ambiente. Build verde ou componente presente não substitui homologação manual. Falhas devem gerar correção na branch e nova execução dos testes.
