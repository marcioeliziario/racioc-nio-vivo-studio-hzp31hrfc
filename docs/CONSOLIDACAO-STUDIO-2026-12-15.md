# Raciocínio Vivo Studio | Consolidação técnica isolada
Data: 2026-12-15

## Origem e isolamento
- Branch de trabalho: `codex/studio-autoria-integrada-20261215`.
- Base: `codex/studio-autoria-piloto-20261214` no SHA `69c10660db3a3889457278825410f07d67ca6162`.
- Fonte seletiva dos componentes visuais e modo professor: `codex/studio-editor-local-mvp-20261214`.
- A branch automática da Hostinger, `main`, migrations, hooks e PocketBase não foram alterados nesta consolidação.
- Nenhuma publicação ou integração com o motor audiovisual foi executada.

## Implementado no código consolidado
1. Mantidos editor de apresentações, documentos de esquema 1, salvamento/recuperação local por usuário, importação/exportação JSON validada por Zod e controles desfazer/refazer da base.
2. Dados visuais opcionais em objetos: fluxo de etapas ou séries de curvas. Os objetos antigos permanecem legíveis sem campo `visual`.
3. Renderização de diagramas e gráficos estruturados, com edição básica de etapas, eixos e séries JSON.
4. Gráficos estruturados têm tabela acessível de valores ilustrativos, rótulos e aviso de não validação clínica.
5. Modo professor inicial abre janela independente de projeção, atualizada pelo estado da cena, com notas fora da região clonada; controles, próxima cena e revelação permanecem na tela de origem.
6. Teste adicional para renderização dos diagramas e gráficos do piloto. **Não executado nesta sessão.**

## Advertências
- A projeção usa uma janela do mesmo navegador, não integra ainda iPad, controle remoto, compartilhamento independente ou proteção contra acesso ao DOM pela própria máquina.
- Os dados persistem apenas no navegador. Não há backup de servidor, sincronização entre dispositivos ou autorização específica por curso.
- Os números de 0 a 100 dos gráficos representam escala visual normalizada e não medidas fisiológicas. Não são apropriados para decisão clínica.
- Diagramas seguem sequência linear e ainda não têm layout livre, reposicionamento e ligações arbitrárias.
- O gráfico conceitual estático da branch-base foi preservado somente como fallback do objeto legado `curva`, sem dados estruturados.
- Foram informadas sete falhas anteriores da suíte do gravador. Sua origem permanece não resolvida; não foi alterado o motor audiovisual.
- A branch-base teve evidência prévia de build e 2 testes do editor passando. **Isso não valida o código consolidado; build, tipagem, testes, lint e navegação real continuam pendentes.**

## Portões de homologação
1. Executar `npm ci` e `npm run build` em checkout limpo da branch consolidada.
2. Executar `npm test -- --run tests/presentations.test.tsx` e a suíte completa; classificar falhas do gravador antes de modificar esse módulo.
3. Testar manualmente criação, edição, reload, importação/exportação, diagramas, curvas e tabela acessível, revelação, projeção independente e fechamento da janela em Chrome e Safari.
4. Revisar a persistência local, conteúdo do piloto e dependências com vulnerabilidades relatadas na branch-base.
5. Revalidar autenticação, acesso direto a `/entrar`, fluxo audiovisual antigo e disponibilidade dos dados antes de cogitar publicação.
6. Somente com autorização expressa revisar a incorporação à branch conectada ao deploy automático.

**Estado:** GO apenas para desenvolvimento/homologação isolada. NO-GO para publicação, comercialização ou uso com dados reais de pacientes.
