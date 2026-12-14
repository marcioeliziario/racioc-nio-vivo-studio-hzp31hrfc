/**
 * Shared server-to-server Raciocínio Vivo licensing protocol v1.
 * Node backend only. DO NOT IMPORT IN VITE / FRONTEND / POCKETBASE JSVM.
 * Rotate RV_BRIDGE_KEY via a secret manager; minimum 32 random bytes.
 */
import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto'
const MAX_SKEW_MS = 60_000
const isId = value => typeof value === 'string' && value.length > 0 && value.length <= 128 &&
  /^[A-Za-z0-9_.:-]+$/.test(value)
const validOrg = value => value === null || isId(value)
const isNonce = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value)
const nowMs = now => now instanceof Date ? now.getTime() : NaN

export function assertBridgeKey(key) {
  if (typeof key !== 'string' || Buffer.byteLength(key, 'utf8') < 32) {
    throw new TypeError('Chave do bridge inválida')
  }
}
export function newNonce() { return randomBytes(16).toString('hex') }
const hmac = (key, payload) => createHmac('sha256', key).update(payload).digest('hex')
const fixedTimeEqual = (a, b) => {
  if (typeof a !== 'string' || !/^[a-f0-9]{64}$/.test(a) ||
    typeof b !== 'string' || !/^[a-f0-9]{64}$/.test(b)) return false
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'))
}

export function makeLookup({ subjectId, organizationId, key, now = new Date(), nonce = newNonce() }) {
  assertBridgeKey(key)
  if (!isId(subjectId) || !validOrg(organizationId) || !isNonce(nonce) ||
      !Number.isFinite(nowMs(now))) throw new TypeError('Consulta inválida')
  const body = { v:1, audience:'rv-club', action:'rights.lookup', subjectId,
    organizationId, nonce, issuedAt:now.toISOString() }
  return { body, signature:hmac(key, JSON.stringify(body)) }
}

export function verifyLookup({ body, signature, key, now = new Date() }) {
  assertBridgeKey(key)
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false
  if (Object.keys(body).sort().join(',') !==
    ['v','audience','action','subjectId','organizationId','nonce','issuedAt'].sort().join(',')) return false
  if (body.v !== 1 || body.audience !== 'rv-club' || body.action !== 'rights.lookup' ||
      !isId(body.subjectId) || !validOrg(body.organizationId) || !isNonce(body.nonce)) return false
  if (typeof body.issuedAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(body.issuedAt)) return false
  const issued = Date.parse(body.issuedAt)
  if (!Number.isFinite(issued) || !Number.isFinite(nowMs(now)) ||
      Math.abs(nowMs(now) - issued) > MAX_SKEW_MS) return false
  return fixedTimeEqual(signature, hmac(key, JSON.stringify(body)))
}

export function signDecision({ request, rights, key, now = new Date() }) {
  assertBridgeKey(key)
  if (!request || !isNonce(request.nonce) || !isId(request.subjectId) ||
      !validOrg(request.organizationId) || !Number.isFinite(nowMs(now))) throw new TypeError('Resposta inválida')
  // rights MUST come from the authoritative Club server and validated session binding.
  const decision = { v:1, audience:'rv-studio', nonce:request.nonce,
    subjectId:request.subjectId, organizationId:request.organizationId,
    studio:rights.studio === true, clubProducer:rights.clubProducer === true,
    standaloneStudio:rights.standaloneStudio === true,
    checkedAt:now.toISOString() }
  return { body:decision, signature:hmac(key, JSON.stringify(decision)) }
}

export function verifyDecision({ response, lookup, key, now = new Date() }) {
  assertBridgeKey(key)
  if (!response || typeof response !== 'object' || !response.body ||
      !lookup || !lookup.body) return false
  const b=response.body, q=lookup.body
  if (typeof b !== 'object' || Array.isArray(b)) return false
  if (Object.keys(b).sort().join(',') !==
    ['v','audience','nonce','subjectId','organizationId','studio','clubProducer','standaloneStudio','checkedAt'].sort().join(',')) return false
  if (b.v!==1 || b.audience!=='rv-studio' || b.nonce!==q.nonce ||
      b.subjectId!==q.subjectId || b.organizationId!==q.organizationId ||
      typeof b.studio!=='boolean' || typeof b.clubProducer!=='boolean' ||
      typeof b.standaloneStudio!=='boolean') return false
  if (b.studio !== (b.clubProducer || b.standaloneStudio)) return false
  const checked=Date.parse(b.checkedAt)
  if (typeof b.checkedAt!=='string' || !Number.isFinite(checked) ||
      !Number.isFinite(nowMs(now)) || Math.abs(nowMs(now)-checked)>MAX_SKEW_MS) return false
  return fixedTimeEqual(response.signature, hmac(key, JSON.stringify(b)))
}
