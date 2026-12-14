import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../../pocketbase/hooks/rv_studio_files.js', import.meta.url), 'utf8')
class ForbiddenError extends Error {}
const record = (data) => ({ getString: (field) => String(data[field] ?? '') })
const verifiedLink = record({ subject_id: 'subject-A', organization_id: 'org-A', verified_at: '2026-12-01T00:00:00Z' })
const validGrant = record({ product: 'studio', source: 'studio_subscription', status: 'active', expires_at: '2099-01-01T00:00:00Z' })

function invoke({ auth = { id: 'user-A' }, links = [verifiedLink], grants = [validGrant], superuser = false, fail = false } = {}) {
  let callback
  const collections = []
  runInNewContext(source, {
    Date, Number, ForbiddenError,
    onFileDownloadRequest: (fn, ...names) => { callback = fn; collections.push(...names) },
  })
  const event = {
    auth,
    hasSuperuserAuth: () => superuser,
    next: () => { event.calls++ },
    calls: 0,
    app: { findRecordsByFilter: (collection, _filter, _sort, _max, _offset, params) => {
      if (fail) throw new Error('DB offline')
      if (collection === 'rv_subject_links') {
        assert.equal(params.userId, auth.id)
        return links
      }
      assert.equal(params.subjectId, 'subject-A')
      assert.equal(params.organizationId, 'org-A')
      return grants
    } },
  }
  let denied = false
  try { callback(event) } catch (err) {
    assert.equal(err instanceof ForbiddenError, true)
    denied = true
  }
  return { calls: event.calls, denied, collections }
}

test('download hook registered for project, slide and settings files', () => {
  assert.deepEqual(invoke().collections, ['studio_projects','studio_slides','studio_settings'])
})

test('files cannot be downloaded without a session, verified link or active entitlement', () => {
  assert.deepEqual(invoke({ auth: null }).calls, 0)
  assert.equal(invoke({ auth: null }).denied, true)
  assert.equal(invoke({ links: [] }).denied, true)
  assert.equal(invoke({ grants: [] }).denied, true)
  assert.equal(invoke({ grants: [record({ product:'studio', source:'studio_subscription', status:'revoked' })] }).denied, true)
})

test('files can be downloaded when Club or standalone Studio entitlement is active', () => {
  assert.equal(invoke().calls, 1)
  assert.equal(invoke({ grants: [record({ product: 'club', source:'club_subscription', status:'active' })] }).calls, 1)
})

test('missing data or truncated history cannot authorize downloads', () => {
  assert.equal(invoke({ fail: true }).denied, true)
  assert.equal(invoke({ grants: Array.from({ length: 500 }, () => validGrant) }).denied, true)
})

test('superuser bypass is explicit', () => {
  assert.equal(invoke({ auth:null, superuser:true }).calls, 1)
})
