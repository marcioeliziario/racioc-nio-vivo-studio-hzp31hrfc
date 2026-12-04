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
    if (!/^application\/json(?:\s*;|\s*$)/i.test(contentType)) return {...denied}
    // A trusted bridge reply is tiny. Refuse oversized or streaming responses
    // before JSON parsing to avoid a memory-amplification response.
    const declaredLength = response.headers?.get?.('content-length')
    if (declaredLength !== null && declaredLength !== undefined &&
        (!/^\d+$/.test(declaredLength) || Number(declaredLength) > 4096)) return {...denied}
    if (!response.body || typeof response.body.getReader !== 'function') return {...denied}
    const reader = response.body.getReader()
    const chunks = []
    let count = 0
    try {
      while (true) {
        const part = await reader.read()
        if (part.done) break
        if (!(part.value instanceof Uint8Array)) return {...denied}
        count += part.value.byteLength
        if (count > 4096) return {...denied}
        chunks.push(part.value)
      }
    } finally {
      try { await reader.cancel() } catch {}
    }
    const bytes = new Uint8Array(count)
    let cursor = 0
    for (const chunk of chunks) { bytes.set(chunk,cursor); cursor+=chunk.byteLength }
    const payload = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes))
    if (!verifyDecision({response:payload,lookup,key,now})) return {...denied}
    return {
      studio:payload.body.studio,
      clubProducer:payload.body.clubProducer,
      standaloneStudio:payload.body.standaloneStudio,
    }
  } catch { return {...denied} }
}
