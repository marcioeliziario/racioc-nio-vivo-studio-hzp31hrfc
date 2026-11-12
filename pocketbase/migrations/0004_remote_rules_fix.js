/**
 * 0004 — Correção das regras de API do controle remoto (v0.0.6A.1).
 *
 * O iPad precisa poder ENCONTRAR a sessão pelo código (listagem de sessões
 * pendentes e não expiradas) para poder solicitá-la, e o código sozinho NÃO
 * autoriza comandos: a aprovação continua sendo manual no Mac
 * (`status: 'aprovada'`), e os comandos só passam com a sessão aprovada.
 */
migrate(
  (app) => {
    const sessions = app.findCollectionByNameOrId('remote_sessions')

    // O código em si é uma credencial temporária de UMA solicitação: dá o direito
    // de "tocar na porta", não o de comandar. A porta é a aprovação no Mac.
    sessions.viewRule =
      "@request.auth.id != '' && (owner = @request.auth.id || controller = @request.auth.id || (status = 'aguardando' && expires_at > @now))"
    sessions.listRule = sessions.viewRule
    sessions.createRule = "@request.auth.id != '' && @request.body.owner = @request.auth.id"
    sessions.updateRule =
      "@request.auth.id != '' && (" +
      // dono: aprova, revoga e expira
      '(owner = @request.auth.id) || ' +
      // iPad autenticado pode se vincular e solicitar — mas só num pedido pendente e válido
      "(controller = '' && status = 'aguardando' && expires_at > @now " +
      "&& @request.body.controller = @request.auth.id && @request.body.status = 'aguardando'))"
    sessions.deleteRule = "@request.auth.id != '' && owner = @request.auth.id"

    app.save(sessions)

    const commands = app.findCollectionByNameOrId('remote_commands')

    // Criar comando exige sessão aprovada e o próprio iPad como controlador.
    commands.createRule =
      "@request.auth.id != '' && controller = @request.auth.id && session.status = 'aprovada' && session.controller = @request.auth.id"
    commands.listRule =
      "@request.auth.id != '' && (owner = @request.auth.id || controller = @request.auth.id)"
    commands.viewRule =
      "@request.auth.id != '' && (owner = @request.auth.id || controller = @request.auth.id)"
    // Apenas a marcação de execução (dono) ou correção do próprio comando.
    commands.updateRule = "@request.auth.id != '' && owner = @request.auth.id"
    commands.deleteRule = null

    app.save(commands)
  },
  (app) => {
    // Sem retorno: as regras anteriores eram versões mais permissivas da 0003 e
    // reverter para elas reintroduziria a brecha; no rollback as regras ficam.
  },
)
