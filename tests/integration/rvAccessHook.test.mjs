import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../../pocketbase/hooks/rv_access.js', import.meta.url), 'utf8')
const entry = (data) => ({ getString: (field) => String(data[field] ?? '') })
const link = (data = {}) => entry({
  local_user: 'user-A',
  subject_id: 'subject-A',
  organization_id: 'org-A',
  verified_at: '2026-12-01T00:00:00Z',
  ...data,
})
const grant = (data = {}) => entry({
  subject_id: 'subject-A',
  organization_id: 'org-A',
  product: 'club',
  source: 'club_subscription',
  status: 'active',
  expires_at: '2099-01-01T00:00:00Z',
  ...data,
})

function invoke({ auth = { id: 'user-A' }, links = [link()], grants = [grant()], fail = false } = {}) {
  let handler
  const sandbox = {
    Date, Number,
    console: { log: () => {} },
    routerAdd: (method, path, fn) => {
      assert.equal(method, 'GET')
      assert.equal(path, '/backend/v1/rv/access')
      handler = fn
    },
    $app: {
      findRecordsByFilter: (collection, filter, sort, limit, offset, params) => {
        if (fail) throw new Error('private database issue')
        if (collection === 'rv_subject_links') {
          assert.equal(params.userId, auth.id)
          return links.filter((v) => v.getString('local_user') === params.userId).slice(0, limit)
        }
        assert.equal(collection, 'rv_entitlements')
        return grants.filter((v) =>
          v.getString('subject_id') === params.subjectId &&
          v.getString('organization_id') === params.organizationId
        ).slice(0, limit)
      },
    },
  }
  runInNewContext(source, sandbox)
  const response = handler({ auth, json: (status, body) => ({ status, body }) })
  return JSON.parse(JSON.stringify(response))
}
const denied = { studio: false, clubProducer: false, includedWithClub: false, standaloneStudio: false }

test('visitor without session receives 401', () => {
  assert.equal(invoke({ auth: null }).status, 401)
})
test('unlinked and unverified users have no rights', () => {
  assert.deepEqual(invoke({ links: [] }).body, denied)
  assert.deepEqual(invoke({ links: [link({ verified_at: '' })] }).body, denied)
  assert.deepEqual(invoke({ links: [link(), link()] }).body, denied)
})
test('a second local user cannot inherit the first user license', () => {
  assert.deepEqual(invoke({ auth: { id: 'user-B' } }).body, denied)
})
test('active Club producer includes Studio', () => {
  assert.deepEqual(invoke().body, { studio: true, clubProducer: true, includedWithClub: true, standaloneStudio: false })
})
test('standalone Studio cannot use Club producer functions', () => {
  const result = invoke({ grants: [grant({ product: 'studio', source: 'studio_subscription' })] })
  assert.deepEqual(result.body, { studio: true, clubProducer: false, includedWithClub: false, standaloneStudio: true })
})
test('expired and suspended grants are rejected', () => {
  assert.deepEqual(invoke({ grants: [grant({ status: 'suspended' })] }).body, denied)
  assert.deepEqual(invoke({ grants: [grant({ expires_at: '2000-01-01T00:00:00Z' })] }).body, denied)
})
test('a recent revocation overrides an older active grant', () => {
  assert.deepEqual(invoke({ grants: [grant({ status: 'revoked' }), grant()] }).body, denied)
})
test('grant of a different organization is not accepted', () => {
  assert.deepEqual(invoke({ grants: [grant({ organization_id: 'org-B' })] }).body, denied)
})
test('storage failures return 503 without disclosing internal error', () => {
  const result = invoke({ fail: true })
  assert.equal(result.status, 503)
  assert.equal(JSON.stringify(result).includes('private database issue'), false)
})

test('truncated entitlement history fails closed with 503', () => {
  const result = invoke({ grants: Array.from({ length: 500 }, () => grant()) })
  assert.equal(result.status, 503)
  assert.equal(result.body.studio, undefined)
})
