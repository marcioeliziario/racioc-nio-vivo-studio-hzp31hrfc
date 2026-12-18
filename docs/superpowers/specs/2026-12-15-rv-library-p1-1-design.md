# RV Library P1.1 — Biblioteca local e autoria científica

## Contexto

A branch `codex/studio-autoria-integrada-20261215` está no SHA `4e6b268b3fcafcf31d7020adb775bd7db0e17f8d`. O Studio já possui apresentações JSON v1, projeção React, ponte de gravação, simulação qualitativa de edema e áudio local. Este ciclo entrega a primeira vertical da biblioteca pessoal para trabalho offline privado, sem alterar PocketBase, infraestrutura, Club, main ou a branch da Hostinger.

## Objetivo

Permitir que uma pessoa autenticada importe imagens e áudios, registre metadados científicos, reutilize os mesmos recursos em várias apresentações e mantenha os arquivos originais intactos no armazenamento local do navegador.

## Fora do escopo

Este ciclo não implementa o pacote `.rvdeck`, editor visual livre, Live, serviços externos, sincronização remota, OCR, extração de figuras de PDF, transcrição automática, upload para o servidor ou mudanças no gravador audiovisual.

## Armazenamento

A camada `rvLibrary` usará IndexedDB com banco versionado e stores separadas para:

- `assets`: binário original, hash SHA-256, MIME validado, tamanho, dimensões quando aplicável e metadados;
- `presentations`: cópias locais dos documentos JSON por usuário, para que a biblioteca consiga verificar referências mesmo em apresentações não abertas;
- `settings` ou metadados de migração, se necessário em versões futuras.

O binário original será imutável. Miniaturas e prévias serão derivadas em memória ou stores explicitamente derivadas, nunca substituirão o original. Nenhum Blob será colocado em `localStorage`.

Cada registro terá `ownerId`, `id`, `sha256`, `schemaVersion`, `createdAt`, `updatedAt`, `title`, `description`, `category`, `tags`, `course`, `theme`, autoria, origem, dados bibliográficos, licença, permissão de reprodução, tipo de uso e estado de revisão científica. Ausência bibliográfica, revisão pendente e autorização ausente serão estados distintos.

A importação validará o conteúdo real do arquivo por assinatura/MIME seguro e rejeitará formatos ativos ou não suportados. Para imagens serão aceitos formatos raster renderizáveis pelo navegador; para áudio, formatos reproduzíveis pelo elemento `audio`. O limite será explícito e testado. SHA-256 será calculado com `crypto.subtle.digest` e usado para detectar duplicatas do mesmo usuário sem apagar o arquivo existente.

## Contrato editorial

`EducationalObject` receberá um vínculo opcional para recurso, sem incorporar o Blob:

- `assetId` e, opcionalmente, `assetSha256` para detectar recurso ausente ou alterado;
- `assetCaption` e referência bibliográfica opcional;
- propriedades de apresentação não destrutivas: posição proporcional, escala, rotação, opacidade, recorte futuro, camada e `revealAt`;
- estrutura de anotações futura separada do recurso: setas, círculos, marcadores e texto.

Documentos existentes sem recurso continuam válidos. IDs duplicados serão rejeitados na validação de importação, incluindo IDs de documentos, cenas e objetos. A biblioteca poderá ser reutilizada por qualquer documento do mesmo usuário.

## Interface

A página de apresentações terá uma biblioteca integrada com:

- importação de arquivo e colagem de imagem;
- lista com miniatura/prévia, título, categoria e estado;
- busca por título, categoria e etiquetas;
- filtros de favoritos, curso e tema;
- formulário de metadados científicos;
- inserção do recurso no slide ativo;
- aviso claro para recurso indisponível e ação de recuperação;
- exclusão bloqueada quando qualquer apresentação do usuário o referencia, incluindo snapshots recuperáveis pelo undo/redo;
- aviso sobre armazenamento local, limites do navegador e necessidade de backup portátil no P1.2.

O áudio terá uma única política de reprodução: o painel do professor e a projeção pública não tocarão o mesmo recurso simultaneamente; a origem e a licença ficarão visíveis no editor.

## Concorrência e ciclo de vida

Operações assíncronas capturarão o `ownerId` e um token de geração da sessão. Resultados de uma sessão anterior serão descartados quando o usuário mudar. Mudanças entre abas usarão `BroadcastChannel` quando disponível ou revalidação ao receber `visibilitychange`; conflitos não sobrescreverão o original sem confirmação. Object URLs, listeners e timers serão limpos no desmontar ou trocar recurso.

## Testes e aceites

- CRUD e migração de versão do IndexedDB;
- hash estável, duplicata por usuário e preservação do original;
- rejeição de conteúdo inválido, MIME enganoso e limite excedido;
- isolamento entre usuários e troca de usuário durante operações pendentes;
- busca, favoritos, etiquetas e reutilização entre apresentações;
- exclusão bloqueada por referências em qualquer documento e undo/redo;
- persistência de áudio e limpeza de object URLs;
- inserção editorial sem alteração do Blob original;
- IDs duplicados rejeitados sem substituir dados existentes;
- compatibilidade com apresentações JSON v1 e os 48 testes existentes;
- TypeScript, build, lint, auditoria e Actions.

O pacote `.rvdeck` será especificado para o P1.2 usando este contrato, mas não fará parte desta implementação.
