//
// E-mail do Studio: roteia o e-mail OFICIAL de redefinição de senha do
// PocketBase pela conta Resend conectada ao projeto (modo owner,
// $connectors.executeAsOwner) e dispara, uma única vez, um e-mail de teste
// e a solicitação de redefinição para o professor.
//
// Remetente fixo: acesso@studio.raciociniovivo.com (domínio verificado na
// Resend, região sa-east-1).
// API de envio: $mails (namespace global da JSVM). A forma antiga `mails.`
// não existe nesta versão do PocketBase e causava "mails is not defined".
//
// Toda a lógica vive DENTRO de cada callback: a JSVM do PocketBase executa
// callbacks em um pool separado e não enxerga declarações de topo de arquivo.
//
// Bootstrap imediato: além do cron de 5 min, o MESMO bootstrap roda uma vez
// no onBootstrap (inicialização do servidor, logo após o deploy) — os MESMOS
// marcadores idempotentes em studio_email_state impedem qualquer reenvio.
//
// Segurança:
//  - Nenhum dado de requisição chega ao executeAsOwner: remetente,
//    destinatário e conteúdo são fixados aqui no hook.
//  - O link/token de redefinição nunca é logado nem retornado — sai apenas
//    dentro do e-mail.
//  - Em caso de rejeição do provedor, o MOTIVO (resumido) é logado nos logs
//    de hooks (visíveis só ao dono no painel) para permitir corrigir o FROM;
//    nada volta na resposta HTTP.
//  - O marcador só é gravado DEPOIS que o provedor aceita o envio: se
//    falhar, fica sem marcador e o próximo ciclo tenta de novo.
//

// Bootstrap único — e-mail de teste + solicitação oficial de redefinição.
cronAdd('studio_email_bootstrap', '*/5 * * * *', () => {
  const app = $app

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

  function runBootstrap() {
    const FROM = 'acesso@studio.raciociniovivo.com'
    const TO = 'marcio.eliziario@hotmail.com'

    function reason(r) {
      let msg = ''
      try {
        if (r && r.error) {
          msg = typeof r.error === 'string' ? r.error : r.error.message || JSON.stringify(r.error)
        }
      } catch (_) {}
      msg = ('' + msg).slice(0, 300)
      return msg
    }

    function sendViaResend(subject, text, html) {
      try {
        const r = $connectors.executeAsOwner('RESEND_SEND_EMAIL', {
          from: FROM,
          to: [TO],
          subject: subject,
          text: text,
          html: html,
        })
        if (!r.successful) {
          console.error(
            'studio email: provider rejected the send (from=' + FROM + '): ' + reason(r),
          )
          return false
        }
        return true
      } catch (err) {
        console.error('studio email: connector call failed (from=' + FROM + '): ' + err)
        return false
      }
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
      console.log('studio bootstrap: test email sent and recorded (from=' + FROM + ')')
    }

    // 2) solicitação OFICIAL de redefinição de senha (link só no e-mail)
    if (stateFlag('password_reset_requested')) return
    try {
      const user = app.findAuthRecordByEmail('users', TO)
      // $mails é o namespace global da JSVM; dispara onMailerRecordPasswordResetSend
      // (que envia via Resend, sem SMTP nativo) — um único envio.
      $mails.sendRecordPasswordReset(app, user)
      console.log('studio bootstrap: official password-reset request dispatched (link not logged)')
    } catch (err) {
      console.error('studio bootstrap: password-reset step failed (will retry): ' + err)
    }
  }

  runBootstrap()
})

// Bootstrap imediato: roda o MESMO bootstrap uma vez na inicialização do
// servidor (após o deploy), respeitando os mesmos marcadores em studio_email_state.
onBootstrap((e) => {
  e.next()

  const app = e.app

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

  function runBootstrapAtServe() {
    try {
      const FROM = 'acesso@studio.raciociniovivo.com'
      const TO = 'marcio.eliziario@hotmail.com'

      function reason(r) {
        let msg = ''
        try {
          if (r && r.error) {
            msg = typeof r.error === 'string' ? r.error : r.error.message || JSON.stringify(r.error)
          }
        } catch (_) {}
        msg = ('' + msg).slice(0, 300)
        return msg
      }

      function sendViaResend(subject, text, html) {
        try {
          const r = $connectors.executeAsOwner('RESEND_SEND_EMAIL', {
            from: FROM,
            to: [TO],
            subject: subject,
            text: text,
            html: html,
          })
          if (!r.successful) {
            console.error(
              'studio email: provider rejected the send (from=' + FROM + '): ' + reason(r),
            )
            return false
          }
          return true
        } catch (err) {
          console.error('studio email: connector call failed (from=' + FROM + '): ' + err)
          return false
        }
      }

      if (stateFlag('test_email_sent') && stateFlag('password_reset_requested')) {
        console.log('studio bootstrap at boot: already completed — nothing to do')
        return
      }

      // 1) e-mail de teste pela conta Resend conectada
      if (!stateFlag('test_email_sent')) {
        const ok = sendViaResend(
          'Raciocínio Vivo Studio — e-mail de teste',
          'Teste do envio transacional do Studio pela conta Resend conectada.',
          '<p>Teste do envio transacional do <strong>Raciocínio Vivo Studio</strong> pela conta Resend conectada.</p>',
        )
        if (!ok) {
          console.error('studio bootstrap at boot: test email failed — cron will retry')
          return
        }
        setStateFlag('test_email_sent', 'sent to ' + TO + ' via ' + FROM)
        console.log('studio bootstrap at boot: test email sent and recorded (from=' + FROM + ')')
      }

      // 2) solicitação OFICIAL de redefinição de senha (link só no e-mail)
      if (stateFlag('password_reset_requested')) return
      try {
        const user = app.findAuthRecordByEmail('users', TO)
        // $mails é o namespace global da JSVM; dispara onMailerRecordPasswordResetSend
        // (que envia via Resend, sem SMTP nativo) — um único envio.
        $mails.sendRecordPasswordReset(app, user)
        console.log(
          'studio bootstrap at boot: official password-reset request dispatched (link not logged)',
        )
      } catch (err) {
        console.error('studio bootstrap at boot: password-reset step failed (will retry): ' + err)
      }
    } catch (err) {
      // A inicialização do servidor nunca deve falhar por causa do bootstrap.
      console.error('studio bootstrap at boot: unexpected error: ' + err)
    }
  }

  runBootstrapAtServe()
})

// Roteia APENAS o e-mail oficial de redefinição de senha do PocketBase pela
// conta Resend conectada (o projeto não tem SMTP configurado). Sem e.next():
// o envio via Resend SUBSTITUI o mailer padrão (que falharia sem SMTP).
onMailerRecordPasswordResetSend((e) => {
  const FROM = 'acesso@studio.raciociniovivo.com'
  const TO = 'marcio.eliziario@hotmail.com'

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

  const to = (e.record && e.record.email && e.record.email()) || TO
  const subject = 'Redefinição de senha — Raciocínio Vivo Studio'

  // Substitui o placeholder {RESET_URL} (não nativo do PocketBase) pelo link
  // real da rota do frontend, com o token url-encoded. O token NUNCA é logado.
  const token = e.meta && e.meta.token ? '' + e.meta.token : ''
  // Host PÚBLICO do preview: o appURL do PocketBase é o host interno
  // (*.shrd01.internal.goskip.dev), inacessível pelo navegador do usuário.
  const PUBLIC_BASE = 'https://raciocinio-vivo-studio-371e1--preview.goskip.app'
  const resetUrl = PUBLIC_BASE + '/confirm-password-reset?token=' + encodeURIComponent(token)
  const fillReset = (s) => ('' + s).split('{RESET_URL}').join(resetUrl)

  const html = e.message && e.message.html ? fillReset(e.message.html) : ''
  const text = e.message && e.message.text ? fillReset(e.message.text) : html

  let ok = false
  try {
    const r = $connectors.executeAsOwner('RESEND_SEND_EMAIL', {
      from: FROM,
      to: [to],
      subject: subject,
      text: text,
      html: html,
    })
    if (!r.successful) {
      let msg = ''
      try {
        if (r && r.error) {
          msg = typeof r.error === 'string' ? r.error : r.error.message || JSON.stringify(r.error)
        }
      } catch (_) {}
      console.error(
        'studio mailer: password-reset email REJECTED by provider (from=' +
          FROM +
          '): ' +
          ('' + msg).slice(0, 300),
      )
    } else {
      ok = true
    }
  } catch (err) {
    console.error('studio mailer: connector call failed (from=' + FROM + '): ' + err)
  }

  if (!ok) {
    console.error('studio mailer: password-reset request not completed — will retry on next run')
    return // sem e.next(): a solicitação não é considerada enviada
  }
  console.log('studio mailer: password-reset email accepted by provider (link not logged)')
  setStateFlag('password_reset_requested', 'official request sent to ' + to + ' via ' + FROM)
}, 'users')
