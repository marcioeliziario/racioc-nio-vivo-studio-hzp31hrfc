/**
 * Studio SERVER-ONLY client. Pass an identity resolved from an authenticated
 * local PocketBase account + verified private subject link. Never accept the
 * subjectId or organizationId from the browser request body.
 * Do not import in Vite or PocketBase JSVM. No caching: revocation must be live.
 */
import { makeLookup, verifyDecision } from './bridgeProtocol.mjs'

const denied = Object.freeze({studio:false,clubProducer:false,standaloneStudio:false})

export async function fetchClubRights({
  identity, key, clubEndpoint, fetchImpl = fetch, now = new Date(), timeoutMs = 2500,
}) {
  if (!identity || typeof identity.subjectId !== 'string' ||
      !Number.isSafeInteger(timeoutMs) || timeoutMs < 200 || timeoutMs > 10_000) return {...denied}
  let target
  try {
    target = new URL(clubEndpoint)
    if (target.protocol !== 'https:' || target.username || target.password ||
        target.search || target.hash || target.pathname !== '/internal/v1/rv/rights') return {...denied}
  } catch { return {...denied} }
  let lookup
  try {
    lookup = makeLookup({subjectId:identity.subjectId,organizationId:identity.organizationId,key,now})
  } catch { return {...denied} }
  try {
    const response = await fetchImpl(target.toString(), {
      method:'POST', redirect:'error', cache:'no-store',
      headers:{'content-type':'application/json','accept':'application/json'},
      body:JSON.stringify(lookup),
      signal:AbortSignal.timeout(timeoutMs),
    })
    if (!response || response.status !== 200) return {...denied}
    const contentType = response.headers?.get?.('content-type') || ''
    if (!contentType.startsWith('application/json')) return {...denied}
    const payload = await response.json()
    if (!verifyDecision({response:payload,lookup,key,now})) return {...denied}
    return {
      studio:payload.body.studio,
      clubProducer:payload.body.clubProducer,
      standaloneStudio:payload.body.standaloneStudio,
    }
  } catch { return {...denied} }
}
