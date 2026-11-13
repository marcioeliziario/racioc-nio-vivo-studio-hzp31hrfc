/**
 * 0006 — Correções funcionais do pareamento remoto (estabilização da 0.0.10).
 *
 * (a) O campo current_state_json não existia na coleção remote_sessions, mas
 *     o cliente (pushState) gravava nele — o iPad nunca recebia o estado do
 *     estúdio ("Aguardando o Mac" para sempre). Campo adicionado aqui.
 *
 * (b) As regras de update da 0005 comparavam @request.body.campo com o valor
 *     gravado para campos que o cliente NÃO envia (session_key, pairing_code,
 *     expires_at, owner). Em PocketBase, campo não submetido resolve como
 *     vazio e a comparação falha — ou seja, o iPad nunca conseguia parear.
 *     As regras agora usam o modificador :changed (falso quando o campo é
 *     ausente OU reenviado sem mudança), que é exatamente a semântica
 *     desejada: o iPad só pode se vincular, sem alterar nada mais.
 */
migrate(
  (app) => {
    const sessions = app.findCollectionByNameOrId('remote_sessions')

    // (a) Estado do estúdio publicado pelo Mac para o iPad.
    if (!sessions.fields.getByName('current_state_json')) {
      sessions.fields.add(new JSONField({ name: 'current_state_json', maxSize: 2000 }))
    }

    // (b) Dono: qualquer transição de status (aprovar/rejeitar/revogar/expirar)
    // e publicação de estado. iPad: só "tocar na porta" — se vincular num
    // pedido pendente, dentro da validade, sem alterar o status nem os campos
    // críticos (ausentes OU reenviados sem mudança = permitido; alterados =
    // negado).
    sessions.updateRule =
      "@request.auth.id != '' && (" +
      '(owner = @request.auth.id) || ' +
      "(controller = '' && status = 'aguardando' && expires_at > @now " +
      "&& @request.body.controller = @request.auth.id && @request.body.status = 'aguardando' " +
      '&& @request.body.session_key:changed = false ' +
      '&& @request.body.pairing_code:changed = false ' +
      '&& @request.body.expires_at:changed = false ' +
      '&& @request.body.owner:changed = false))'

    app.save(sessions)
  },
  (app) => {
    // Sem rollback: as regras da 0005 bloqueavam o pareamento legítimo do iPad.
  },
)
