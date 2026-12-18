# RV Presenter Control — arquitetura P4

## Estado

Contrato planejado, implementação não iniciada. A base atual usa a tela `Apresentacoes`, estado local de cena/revelação e janela de projeção React. O módulo deverá ser extraído para um controlador compartilhado antes da homologação presencial.

## Modelo de comando

```ts
type PresenterCommand =
  | 'next'
  | 'previous'
  | 'reveal'
  | 'hide'
  | 'pointer'
  | 'focus'
  | 'zoom'
  | 'clear-overlay'
```

Um `PresenterSession` conterá documento, cena, etapa de revelação, overlays temporários, estado de áudio e conexão de projeção. Teclado, controles manuais e RV Remote enviarão comandos para o mesmo reducer. O reducer não escreverá alterações temporárias de volta ao documento salvo.

## Teclado e passadores

Usar `keydown` em uma camada ativa apenas durante o modo apresentação. O handler deverá:

- verificar `event.target` e ignorar inputs, textareas, selects, contenteditables e elementos com role de edição;
- aplicar mapeamento configurável com defaults de setas, PageUp/PageDown, espaço, Enter e Escape;
- chamar `preventDefault` apenas quando o comando for reconhecido e o foco não for editorial;
- registrar o último comando em uma tela de teste, sem enviar dados externos.

Safari e Chrome podem expor diferenças de foco, fullscreen e teclas reservadas. O controle manual continuará disponível.

## Overlays públicos

Pointer, destaque, zoom e marcações serão objetos efêmeros de apresentação, com coordenadas normalizadas em 16:9. A projeção receberá o mesmo snapshot de overlays por portal/estado compartilhado. A imagem original e o documento permanecem intactos. `clear-overlay` remove apenas a camada temporária.

## RV Remote futuro

A interface móvel será um cliente de sessão, nunca uma cópia independente do documento. A sessão precisará de token, expiração, autorização, sequência de eventos, reconexão e fallback manual. Sem backend ou transporte autorizado, o recurso fica bloqueado e não deve ser simulado como sincronização real.

## Testes planejados

- reducer de comandos e revelação;
- foco em formulário não navega;
- mapping customizado;
- overlays não alteram documento;
- projeção recebe overlay e nunca notas;
- perda do canal remoto preserva controle local;
- teclado offline;
- duas janelas com estado consistente;
- suporte e limitações Chrome/Safari documentados.
