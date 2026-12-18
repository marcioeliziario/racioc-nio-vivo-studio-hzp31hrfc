# Editor de apresentações: estado de homologação

Base: branch de desenvolvimento separada de `codex/studio-cloudflare-homolog-20261214`. Não publicar sem aprovação.

O editor cria apresentações independentes, slides, objetos textuais, notas, revelações e JSON. O armazenamento usa localStorage por identificador de usuário, no mesmo navegador e dispositivo. Não é isolamento criptográfico, sincronização, backup nem substituto de persistência autenticada no servidor. Não inserir dados de pacientes. O botão de importação aceita apenas documentos estruturados da versão 1, até 5 MB, e cria uma cópia. Se o armazenamento não puder ser lido, a tela bloqueia a edição e não o sobrescreve. A exportação deve ser verificada manualmente no navegador antes de confiar nela.

O modo de apresentação usa a mesma tela e não oferece projeção independente; suas notas podem ser vistas pelo público ao abrir o painel de notas. Diagrama e gráfico são tipos textuais, não editores gráficos. O piloto está em revisão, e é fictício; não há validação clínica. Não há PDF, versões persistentes, drag and drop, projetos hierárquicos, autenticação de teste isolada, IA ou integração com a gravação.

Testes em jsdom verificam criação, edição, salvamento, remontagem, revelação e preservação de dados ilegíveis. São simulações, não homologação em navegador ou entre usuários. A suíte audiovisual pré-existente tem falhas em gravação simulada e recuperação parcial; não se deve concluir que gravação, falhas ou recuperação foram validadas. `pnpm test` executa a suíte, incluindo esses testes, e retorna falha enquanto as pendências persistirem. A instalação das dependências de teste está declarada no package.json.

A Hostinger confirmou o commit 6ec8692 e implantação concluída, mas implantação automática, Cloudflare, rota direta /entrar, autenticação real, Skip, backups e a VPS exigem nova confirmação. O build e TypeScript passaram. `pnpm audit --prod` não apontou vulnerabilidades conhecidas após atualização de react-router-dom para 7.18.7; isso não equivale à auditoria completa do servidor ou de dependências de desenvolvimento. O build informa bundle acima de 500 kB. Nada foi implantado.
