// Consulta SOMENTE leitura das licenças do usuário autenticado no PocketBase local.
// Fase preparatória: não autentica em outro serviço, não cria vínculos nem concede licenças.
// Em caso de inconsistência, falha fechada (nenhum acesso).
routerAdd('GET', '/backend/v1/rv/access', function (e) {
  if (!e.auth || !e.auth.id) {
    return e.json(401, { message: 'Autenticação necessária.' })
  }

  try {
    var links = $app.findRecordsByFilter(
      'rv_subject_links',
      'local_user = {:userId}',
      '-created',
      2,
      0,
      { userId: e.auth.id },
    )

    // Vínculos duplicados, não verificados ou ausentes jamais concedem licença.
    if (links.length !== 1 || !links[0].getString('verified_at')) {
      return e.json(200, {
        studio: false,
        clubProducer: false,
        includedWithClub: false,
        standaloneStudio: false,
      })
    }

    var subjectId = links[0].getString('subject_id')
    var organizationId = links[0].getString('organization_id')
    if (!subjectId) {
      return e.json(200, {
        studio: false,
        clubProducer: false,
        includedWithClub: false,
        standaloneStudio: false,
      })
    }

    var grants = $app.findRecordsByFilter(
      'rv_entitlements',
      'subject_id = {:subjectId} && organization_id = {:organizationId}',
      '-updated',
      500,
      0,
      { subjectId: subjectId, organizationId: organizationId },
    )

    // A consulta não pode ignorar registros adicionais e conceder direitos desatualizados.
    if (grants.length >= 500) {
      return e.json(503, { message: 'Não foi possível confirmar a licença.' })
    }

    var now = Date.now()
    var club = false
    var studio = false
    var seen = {}
    for (var i = 0; i < grants.length; i++) {
      var grant = grants[i]
      var product = grant.getString('product')
      var source = grant.getString('source')
      // O registro mais recente de cada produto/origem prevalece, inclusive
      // quando revogado. Um registro antigo ativo não reativa a licença.
      var key = product + ':' + source
      if (seen[key]) continue
      seen[key] = true
      var status = grant.getString('status')
      if (status !== 'active' && status !== 'trialing') continue
      var expiry = grant.getString('expires_at')
      if (expiry) {
        var deadline = Date.parse(expiry)
        if (!Number.isFinite(deadline) || deadline <= now) continue
      }
      if (product === 'club' && (source === 'club_subscription' || source === 'admin_grant')) {
        club = true
      }
      if (product === 'studio' && (source === 'studio_subscription' || source === 'admin_grant')) {
        studio = true
      }
    }

    return e.json(200, {
      studio: club || studio,
      clubProducer: club,
      includedWithClub: club,
      standaloneStudio: studio,
    })
  } catch (error) {
    // Nenhum detalhe interno ou registro de licença é enviado ao navegador.
    console.log('rv/access indisponível')
    return e.json(503, { message: 'Não foi possível confirmar a licença.' })
  }
})
