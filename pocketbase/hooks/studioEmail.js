//
// E-mail do Studio: roteia o e-mail OFICIAL de redefinição de senha do
// PocketBase pela conta Resend conectada ao projeto (modo owner,
// $connectors.executeAsOwner) e dispara, uma única vez, um e-mail de teste
// e a solicitação de redefinição para o professor.
//
// Toda a lógica vive DENTRO de cada callback: a JSVM do PocketBase executa
// callbacks em um pool separado e não enxerga declarações de topo de arquivo.
//
// Segurança:
//  - Nenhum dado de requisição chega ao executeAsOwner: remetente,
//    destinatário e conteúdo são fixados aqui no hook.
//  - O link/token de redefinição nunca é logado nem retornado — sai apenas
//    dentro do e-mail.
//  - Erros do provedor nunca voltam na resposta nem no log.
//  - O bootstrap roda a cada 5 minutos mas só envia uma vez (marcadores em
//    studio_email_state, coleção visível só ao superuser); reenvios só
//    acontecem se o provedor recusar o envio anterior.
//

// Bootstrap único: e-mail de teste + solicitação oficial de redefinição.
cronAdd('studio_email_bootstrap', '*/5 * * * *', () => {
  const FROM = 'onboarding@resend.dev'
  const TO = 'marcio.eliziario@hotmail.com'
  const app = $app

  function sendViaResend(subject, text, html) {
    const r = $connectors.executeAsOwner('RESEND_SEND_EMAIL', {
      from: FROM,
      to: [TO],
      subject: subject,
      text: text,
      html: html,
    })
    if (!r.successful) {
      console.error('studio email: provider rejected the send')
      return false
    }
    return true
  }

  function stateFlag(key) {
    try {
      app.findFirstRecordByFilter('studio_email_state', 'key = {:key}', { key: key })
      return true
    } catch (_) {
      return false
    }
  }

  function setStateFlag(key, detail) {
    if (stateFlag(key)) return
    const col = app.findCollectionByNameOrId('studio_email_state')
    const rec = new Record(col)
    rec.set('key', key)
    rec.set('detail', detail || '')
    app.save(rec)
  }

  // 1) e-mail de teste pela conta Resend conectada
  if (!stateFlag('test_email_sent')) {
    const ok = sendViaResend(
      'Raciocínio Vivo Studio — e-mail de teste',
      'Teste do envio transacional do Studio pela conta Resend conectada.',
      '<p>Teste do envio transacional do <strong>Raciocínio Vivo Studio</strong> pela conta Resend conectada.</p>',
    )
    if (!ok) {
      console.error('studio bootstrap: test email failed — will retry on next run')
      return
    }
    setStateFlag('test_email_sent', 'sent to ' + TO + ' via ' + FROM)
    console.log('studio bootstrap: test email sent and recorded')
  }

  // 2) solicitação OFICIAL de redefinição de senha (link só no e-mail)
  if (stateFlag('password_reset_requested')) return
  try {
    const user = app.findAuthRecordByEmail('users', TO)
    mails.sendRecordPasswordReset(app, user)
    console.log('studio bootstrap: official password-reset request dispatched (link not logged)')
  } catch (err) {
    console.error('studio bootstrap: password-reset step failed (will retry): ' + err)
  }
})

// Roteia APENAS o e-mail oficial de redefinição de senha do PocketBase pela
// conta Resend conectada (o projeto não tem SMTP configurado). Sem e.next():
// o envio via Resend SUBSTITUI o mailer padrão (que falharia sem SMTP).
onMailerRecordPasswordResetSend((e) => {
  const TO = 'marcio.eliziario@hotmail.com'
  const FROM = 'onboarding@resend.dev'

  function sendViaResend(subject, text, html) {
    const r = $connectors.executeAsOwner('RESEND_SEND_EMAIL', {
      from: FROM,
      to: [TO],
      subject: subject,
      text: text,
      html: html,
    })
    if (!r.successful) {
      console.error('studio email: provider rejected the send')
      return false
    }
    return true
  }

  function stateFlag(key) {
    try {
      e.app.findFirstRecordByFilter('studio_email_state', 'key = {:key}', { key: key })
      return true
    } catch (_) {
      return false
    }
  }

  function setStateFlag(key, detail) {
    if (stateFlag(key)) return
    const col = e.app.findCollectionByNameOrId('studio_email_state')
    const rec = new Record(col)
    rec.set('key', key)
    rec.set('detail', detail || '')
    e.app.save(rec)
  }

  const to = TO
  const subject = 'Redefinição de senha — Raciocínio Vivo Studio'
  const html = e.message && e.message.html ? '' + e.message.html : ''
  const text = e.message && e.message.text ? '' + e.message.text : html

  const ok = sendViaResend(subject, text, html)
  if (!ok) {
    console.error(
      'studio mailer: password-reset email REJECTED by provider — request not completed',
    )
    return // sem e.next(): a solicitação não é considerada enviada
  }
  console.log('studio mailer: password-reset email accepted by provider (link not logged)')
  setStateFlag('password_reset_requested', 'official request sent to ' + to + ' via ' + FROM)
}, 'users')
