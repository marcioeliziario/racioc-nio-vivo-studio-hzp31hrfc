import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../../pocketbase/hooks/rv_studio_gate.js', import.meta.url), 'utf8')
const record = (data) => ({ getString: (key) => String(data[key] ?? '') })
const verifiedLink = record({
  subject_id: 'subject-A', organization_id: 'org-A', verified_at: '2026-12-01T00:00:00Z',
})
const club = record({ product: 'club', source: 'club_subscription', status: 'active', expires_at: '2099-01-01T00:00:00Z' })
const studio = record({ product: 'studio', source: 'studio_subscription', status: 'active', expires_at: '2099-01-01T00:00:00Z' })

class ForbiddenError extends Error {}

function handlers() {
  const actions = new Map()
  const callbacks = {
    onRecordsListRequest: 'list',
    onRecordViewRequest: 'view',
    onRecordCreateRequest: 'create',
    onRecordUpdateRequest: 'update',
    onRecordDeleteRequest: 'delete',
  }
  const context = { ForbiddenError, Date, Number }
  for (const [fn, action] of Object.entries(callbacks)) {
    context[fn] = (handler, ...collections) => {
      for (const collection of collections) actions.set(action + ':' + collection, handler)
    }
  }
  runInNewContext(source, context)
  return actions
}

function request(handler, { auth = { id: 'user-A' }, superuser = false, links = [verifiedLink], grants = [club], fail = false } = {}) {
  let called = 0
  const event = {
    auth,
    hasSuperuserAuth: () => superuser,
    next: () => { called += 1 },
    app: { findRecordsByFilter: (name, _filter, _sort, _limit, _offset, params) => {
      if (fail) throw new Error('database temporarily unavailable')
      if (name === 'rv_subject_links') {
        assert.equal(params.userId, auth.id)
        return links
      }
      assert.equal(name, 'rv_entitlements')
      assert.equal(params.subjectId, 'subject-A')
      assert.equal(params.organizationId, 'org-A')
      return grants
    } },
  }
  let denied = false
  try { handler(event) } catch (error) {
    assert.equal(error instanceof ForbiddenError, true)
    denied = true
  }
  return { called, denied }
}

const all = handlers()
const collections = ['studio_projects','studio_slides','studio_takes','studio_settings',
  'studio_scenes','remote_sessions','remote_commands']
const actions = ['list','view','create','update','delete']

test('all protected REST CRUD operations are registered', () => {
  assert.equal(all.size, collections.length * actions.length)
  for (const collection of collections) for (const action of actions) {
    assert.equal(typeof all.get(action + ':' + collection), 'function')
  }
})

test('unauthenticated and unlinked user is denied on all collections and actions', () => {
  for (const handler of all.values()) {
    assert.deepEqual(request(handler, { auth: null }), { called: 0, denied: true })
    assert.deepEqual(request(handler, { links: [] }), { called: 0, denied: true })
  }
})

test('valid Club producer and standalone Studio may access all guarded endpoints', () => {
  for (const handler of all.values()) {
    assert.deepEqual(request(handler), { called: 1, denied: false })
    assert.deepEqual(request(handler, { grants: [studio] }), { called: 1, denied: false })
  }
})

test('expired, revoked, suspended and unknown license sources are denied', () => {
  for (const status of ['revoked','expired','suspended']) {
    assert.deepEqual(request(all.get('create:studio_projects'), {
      grants: [record({ product:'club', source:'club_subscription', status })],
    }), { called: 0, denied: true })
  }
  assert.equal(request(all.get('view:studio_projects'), {
    grants: [record({ product:'studio', source:'club_subscription', status:'active' })],
  }).denied, true)
})

test('newest revocation overrides old active Club grant', () => {
  assert.equal(request(all.get('list:studio_projects'), {
    grants: [record({ product:'club', source:'club_subscription', status:'revoked' }), club],
  }).denied, true)
})

test('database failures are fail-closed and superuser bypass is explicit', () => {
  const action = all.get('update:studio_projects')
  assert.deepEqual(request(action, { fail: true }), { called: 0, denied: true })
  assert.deepEqual(request(action, { auth: null, superuser: true }), { called: 1, denied: false })
})
