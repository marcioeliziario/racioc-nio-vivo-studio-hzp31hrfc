# Raciocínio Vivo Studio — autoria educacional piloto

## Objetivo

Entregar uma primeira versão revisável do fluxo de autoria de apresentações sem alterar o PocketBase, o motor audiovisual, o Skip Cloud ou a branch conectada ao deploy automático.

## Escopo

- criar e editar apresentações;
- salvar e recuperar projetos por usuário no armazenamento local do navegador;
- importar e exportar documentos JSON validados;
- organizar slides e objetos educacionais;
- definir revelação progressiva;
- apresentar o material com navegação por slide e etapa;
- preservar notas privadas do professor no modo de edição;
- disponibilizar um piloto fictício sobre congestão e perfusão, marcado como em revisão científica.

## Modelo e limites

O contrato existente em `src/lib/presentations/document.ts` permanece a fonte do modelo portátil. O armazenamento local é deliberado nesta fase porque não exige migration nem alteração no banco existente. A exportação JSON funciona como cópia de segurança e ponte para uma persistência futura homologada.

O conteúdo clínico é demonstrativo, sem dados identificáveis e sem valores destinados a decisão clínica. O motor audiovisual continua separado do modelo de apresentações para evitar regressão no fluxo de gravação.

## Validação

A entrega será validada com a suíte Vitest existente, build Vite e inspeção em servidor local. A publicação na Hostinger fica fora deste change até aprovação explícita posterior.
