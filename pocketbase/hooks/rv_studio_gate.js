// Gate de licença Studio nos endpoints REST das coleções.
// NÃO ativar em produção antes de provisionar identidade/licença central confiável,
// testar contas legadas e garantir que controlo remoto ainda funciona com regras de dono.
// Preserva as regras owner da própria coleção; acrescenta checagem de entitlement.
// Não protege automaticamente realtime, arquivo raw ou endpoints customizados.
onRecordsListRequest((e) => {
  // O código é local a cada callback por isolamento do JSVM do PocketBase.
  if (e.hasSuperuserAuth()) return e.next()
  if (!e.auth || !e.auth.id) throw new ForbiddenError('Licença Studio necessária.')
  try {
    var links = e.app.findRecordsByFilter(
      'rv_subject_links', 'local_user = {:userId}', '-created', 2, 0,
      { userId: e.auth.id },
    )
    if (links.length !== 1 || !links[0].getString('verified_at')) {
      throw new ForbiddenError('Licença Studio necessária.')
    }
    var subjectId = links[0].getString('subject_id')
    var organizationId = links[0].getString('organization_id')
    if (!subjectId) throw new ForbiddenError('Licença Studio necessária.')
    var grants = e.app.findRecordsByFilter(
      'rv_entitlements',
      'subject_id = {:subjectId} && organization_id = {:organizationId}',
      '-updated', 500, 0,
      { subjectId: subjectId, organizationId: organizationId },
    )
    // Evita autorização com paginação truncada que poderia omitir uma revogação.
    if (grants.length >= 500) throw new ForbiddenError('Licença Studio necessária.')
    var now = Date.now()
    var seen = {}
    var authorized = false
    for (var i = 0; i < grants.length; i++) {
      var item = grants[i]
      var product = item.getString('product')
      var source = item.getString('source')
      var key = product + ':' + source
      if (seen[key]) continue
      seen[key] = true
      var status = item.getString('status')
      if (status !== 'active' && status !== 'trialing') continue
      var expiry = item.getString('expires_at')
      if (expiry && (!Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) <= now)) continue
      if (product === 'club' && (source === 'club_subscription' || source === 'admin_grant')) {
        authorized = true
      }
      if (product === 'studio' && (source === 'studio_subscription' || source === 'admin_grant')) {
        authorized = true
      }
    }
    if (!authorized) throw new ForbiddenError('Licença Studio necessária.')
    return e.next()
  } catch (err) {
    // Nunca transforma indisponibilidade do banco em autorização implícita.
    if (err instanceof ForbiddenError) throw err
    throw new ForbiddenError('Licença Studio não pôde ser validada.')
  }
}, 'studio_projects', 'studio_slides', 'studio_takes', 'studio_settings', 'studio_scenes', 'remote_sessions', 'remote_commands')

onRecordViewRequest((e) => {
  // O código é local a cada callback por isolamento do JSVM do PocketBase.
  if (e.hasSuperuserAuth()) return e.next()
  if (!e.auth || !e.auth.id) throw new ForbiddenError('Licença Studio necessária.')
  try {
    var links = e.app.findRecordsByFilter(
      'rv_subject_links', 'local_user = {:userId}', '-created', 2, 0,
      { userId: e.auth.id },
    )
    if (links.length !== 1 || !links[0].getString('verified_at')) {
      throw new ForbiddenError('Licença Studio necessária.')
    }
    var subjectId = links[0].getString('subject_id')
    var organizationId = links[0].getString('organization_id')
    if (!subjectId) throw new ForbiddenError('Licença Studio necessária.')
    var grants = e.app.findRecordsByFilter(
      'rv_entitlements',
      'subject_id = {:subjectId} && organization_id = {:organizationId}',
      '-updated', 500, 0,
      { subjectId: subjectId, organizationId: organizationId },
    )
    // Evita autorização com paginação truncada que poderia omitir uma revogação.
    if (grants.length >= 500) throw new ForbiddenError('Licença Studio necessária.')
    var now = Date.now()
    var seen = {}
    var authorized = false
    for (var i = 0; i < grants.length; i++) {
      var item = grants[i]
      var product = item.getString('product')
      var source = item.getString('source')
      var key = product + ':' + source
      if (seen[key]) continue
      seen[key] = true
      var status = item.getString('status')
      if (status !== 'active' && status !== 'trialing') continue
      var expiry = item.getString('expires_at')
      if (expiry && (!Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) <= now)) continue
      if (product === 'club' && (source === 'club_subscription' || source === 'admin_grant')) {
        authorized = true
      }
      if (product === 'studio' && (source === 'studio_subscription' || source === 'admin_grant')) {
        authorized = true
      }
    }
    if (!authorized) throw new ForbiddenError('Licença Studio necessária.')
    return e.next()
  } catch (err) {
    // Nunca transforma indisponibilidade do banco em autorização implícita.
    if (err instanceof ForbiddenError) throw err
    throw new ForbiddenError('Licença Studio não pôde ser validada.')
  }
}, 'studio_projects', 'studio_slides', 'studio_takes', 'studio_settings', 'studio_scenes', 'remote_sessions', 'remote_commands')

onRecordCreateRequest((e) => {
  // O código é local a cada callback por isolamento do JSVM do PocketBase.
  if (e.hasSuperuserAuth()) return e.next()
  if (!e.auth || !e.auth.id) throw new ForbiddenError('Licença Studio necessária.')
  try {
    var links = e.app.findRecordsByFilter(
      'rv_subject_links', 'local_user = {:userId}', '-created', 2, 0,
      { userId: e.auth.id },
    )
    if (links.length !== 1 || !links[0].getString('verified_at')) {
      throw new ForbiddenError('Licença Studio necessária.')
    }
    var subjectId = links[0].getString('subject_id')
    var organizationId = links[0].getString('organization_id')
    if (!subjectId) throw new ForbiddenError('Licença Studio necessária.')
    var grants = e.app.findRecordsByFilter(
      'rv_entitlements',
      'subject_id = {:subjectId} && organization_id = {:organizationId}',
      '-updated', 500, 0,
      { subjectId: subjectId, organizationId: organizationId },
    )
    // Evita autorização com paginação truncada que poderia omitir uma revogação.
    if (grants.length >= 500) throw new ForbiddenError('Licença Studio necessária.')
    var now = Date.now()
    var seen = {}
    var authorized = false
    for (var i = 0; i < grants.length; i++) {
      var item = grants[i]
      var product = item.getString('product')
      var source = item.getString('source')
      var key = product + ':' + source
      if (seen[key]) continue
      seen[key] = true
      var status = item.getString('status')
      if (status !== 'active' && status !== 'trialing') continue
      var expiry = item.getString('expires_at')
      if (expiry && (!Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) <= now)) continue
      if (product === 'club' && (source === 'club_subscription' || source === 'admin_grant')) {
        authorized = true
      }
      if (product === 'studio' && (source === 'studio_subscription' || source === 'admin_grant')) {
        authorized = true
      }
    }
    if (!authorized) throw new ForbiddenError('Licença Studio necessária.')
    return e.next()
  } catch (err) {
    // Nunca transforma indisponibilidade do banco em autorização implícita.
    if (err instanceof ForbiddenError) throw err
    throw new ForbiddenError('Licença Studio não pôde ser validada.')
  }
}, 'studio_projects', 'studio_slides', 'studio_takes', 'studio_settings', 'studio_scenes', 'remote_sessions', 'remote_commands')

onRecordUpdateRequest((e) => {
  // O código é local a cada callback por isolamento do JSVM do PocketBase.
  if (e.hasSuperuserAuth()) return e.next()
  if (!e.auth || !e.auth.id) throw new ForbiddenError('Licença Studio necessária.')
  try {
    var links = e.app.findRecordsByFilter(
      'rv_subject_links', 'local_user = {:userId}', '-created', 2, 0,
      { userId: e.auth.id },
    )
    if (links.length !== 1 || !links[0].getString('verified_at')) {
      throw new ForbiddenError('Licença Studio necessária.')
    }
    var subjectId = links[0].getString('subject_id')
    var organizationId = links[0].getString('organization_id')
    if (!subjectId) throw new ForbiddenError('Licença Studio necessária.')
    var grants = e.app.findRecordsByFilter(
      'rv_entitlements',
      'subject_id = {:subjectId} && organization_id = {:organizationId}',
      '-updated', 500, 0,
      { subjectId: subjectId, organizationId: organizationId },
    )
    // Evita autorização com paginação truncada que poderia omitir uma revogação.
    if (grants.length >= 500) throw new ForbiddenError('Licença Studio necessária.')
    var now = Date.now()
    var seen = {}
    var authorized = false
    for (var i = 0; i < grants.length; i++) {
      var item = grants[i]
      var product = item.getString('product')
      var source = item.getString('source')
      var key = product + ':' + source
      if (seen[key]) continue
      seen[key] = true
      var status = item.getString('status')
      if (status !== 'active' && status !== 'trialing') continue
      var expiry = item.getString('expires_at')
      if (expiry && (!Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) <= now)) continue
      if (product === 'club' && (source === 'club_subscription' || source === 'admin_grant')) {
        authorized = true
      }
      if (product === 'studio' && (source === 'studio_subscription' || source === 'admin_grant')) {
        authorized = true
      }
    }
    if (!authorized) throw new ForbiddenError('Licença Studio necessária.')
    return e.next()
  } catch (err) {
    // Nunca transforma indisponibilidade do banco em autorização implícita.
    if (err instanceof ForbiddenError) throw err
    throw new ForbiddenError('Licença Studio não pôde ser validada.')
  }
}, 'studio_projects', 'studio_slides', 'studio_takes', 'studio_settings', 'studio_scenes', 'remote_sessions', 'remote_commands')

onRecordDeleteRequest((e) => {
  // O código é local a cada callback por isolamento do JSVM do PocketBase.
  if (e.hasSuperuserAuth()) return e.next()
  if (!e.auth || !e.auth.id) throw new ForbiddenError('Licença Studio necessária.')
  try {
    var links = e.app.findRecordsByFilter(
      'rv_subject_links', 'local_user = {:userId}', '-created', 2, 0,
      { userId: e.auth.id },
    )
    if (links.length !== 1 || !links[0].getString('verified_at')) {
      throw new ForbiddenError('Licença Studio necessária.')
    }
    var subjectId = links[0].getString('subject_id')
    var organizationId = links[0].getString('organization_id')
    if (!subjectId) throw new ForbiddenError('Licença Studio necessária.')
    var grants = e.app.findRecordsByFilter(
      'rv_entitlements',
      'subject_id = {:subjectId} && organization_id = {:organizationId}',
      '-updated', 500, 0,
      { subjectId: subjectId, organizationId: organizationId },
    )
    // Evita autorização com paginação truncada que poderia omitir uma revogação.
    if (grants.length >= 500) throw new ForbiddenError('Licença Studio necessária.')
    var now = Date.now()
    var seen = {}
    var authorized = false
    for (var i = 0; i < grants.length; i++) {
      var item = grants[i]
      var product = item.getString('product')
      var source = item.getString('source')
      var key = product + ':' + source
      if (seen[key]) continue
      seen[key] = true
      var status = item.getString('status')
      if (status !== 'active' && status !== 'trialing') continue
      var expiry = item.getString('expires_at')
      if (expiry && (!Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) <= now)) continue
      if (product === 'club' && (source === 'club_subscription' || source === 'admin_grant')) {
        authorized = true
      }
      if (product === 'studio' && (source === 'studio_subscription' || source === 'admin_grant')) {
        authorized = true
      }
    }
    if (!authorized) throw new ForbiddenError('Licença Studio necessária.')
    return e.next()
  } catch (err) {
    // Nunca transforma indisponibilidade do banco em autorização implícita.
    if (err instanceof ForbiddenError) throw err
    throw new ForbiddenError('Licença Studio não pôde ser validada.')
  }
}, 'studio_projects', 'studio_slides', 'studio_takes', 'studio_settings', 'studio_scenes', 'remote_sessions', 'remote_commands')
