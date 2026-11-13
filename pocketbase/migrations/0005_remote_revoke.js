/**
 * 0005 — Revogação persistida e hardening do pareamento remoto (v0.0.10).
 *
 * Regras de servidor (não só UI):
 *  (a) o dono da sessão controla o ciclo de vida: aprova, rejeita, revoga e deleta;
 *  (b) comandos só entram com sessão aprovada, não expirada e com o próprio
 *      iPad ainda como controlador;
 *  (c) códigos expirados, revogados ou já recusados não permitem novo pareamento:
 *      o update do iPad continua restrito a um registro 'aguardando', pendente e
 *      dentro da validade — e o serviço expira sessões antigas antes de gerar
 *      um código novo (uso único por código).
 */
migrate(
  (app) => {
    const sessions = app.findCollectionByNameOrId('remote_sessions')

    // Dono vê; iPad só vê a própria sessão; código ainda válido é visível
    // para o pareamento, mas um código expirado/revogado some da lista
    // pública de pareamento.
    sessions.viewRule =
      "@request.auth.id != '' && (owner = @request.auth.id || (controller != '' && controller = @request.auth.id) || (status = 'aguardando' && controller = '' && expires_at > @now))"
    sessions.listRule = sessions.viewRule

    sessions.createRule =
      "@request.auth.id != '' && @request.body.owner = @request.auth.id && @request.body.status = 'aguardando' && @request.body.controller = ''"

    // Dono: qualquer transição de status (aprovar/rejeitar/revogar/expirar) e
    // publicação de estado. iPad: só "tocar na porta" — se vincular num pedido
    // pendente, dentro da validade e sem mudar o status nem os campos críticos.
    sessions.updateRule =
      "@request.auth.id != '' && (" +
      '(owner = @request.auth.id) || ' +
      "(controller = '' && status = 'aguardando' && expires_at > @now " +
      "&& @request.body.controller = @request.auth.id && @request.body.status = 'aguardando' " +
      '&& @request.body.session_key = session_key && @request.body.pairing_code = pairing_code ' +
      '&& @request.body.expires_at = expires_at && @request.body.owner = owner))'

    // Sessão só pode ser deletada pelo dono.
    sessions.deleteRule = "@request.auth.id != '' && owner = @request.auth.id"

    app.save(sessions)

    const commands = app.findCollectionByNameOrId('remote_commands')

    // (b) Comando exige sessão aprovada, não expirada e o próprio iPad como
    // controlador — revogada/expirada/rejeitada nunca comanda.
    commands.createRule =
      "@request.auth.id != '' && controller = @request.auth.id && " +
      "session.status = 'aprovada' && session.controller = @request.auth.id && session.expires_at > @now"

    commands.listRule =
      "@request.auth.id != '' && (owner = @request.auth.id || controller = @request.auth.id)"
    commands.viewRule = commands.listRule
    // Dono confirma execução; iPad pode corrigir o próprio comando enquanto a sessão vale.
    commands.updateRule =
      "@request.auth.id != '' && (owner = @request.auth.id || (controller = @request.auth.id && session.status = 'aprovada' && session.expires_at > @now))"
    commands.deleteRule = null

    app.save(commands)
  },
  (app) => {
    // Sem rollback das regras (versões anteriores eram mais permissivas).
  },
)
