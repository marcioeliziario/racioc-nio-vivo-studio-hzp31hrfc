/**
 * Hook (v0.0.10, lado do Mac): publica o estado do estúdio (projeto ativo e
 * slide atual) na sessão remota — o iPad lê via subscription PocketBase.
 */
import { useEffect } from 'react'
import { remoteService } from '@/services/remoteControl'
import type { RemoteSession } from '@/services/remoteControl'

const useRemoteStudioState = (
  session: RemoteSession | null,
  projectId: string | null,
  slideIndex: number,
  slideCount: number,
) => {
  useEffect(() => {
    if (!session || session.status !== 'aprovada') return
    const payload = {
      projectId: projectId ?? '',
      slideIndex: Math.max(0, slideIndex),
      slideCount: Math.max(0, slideCount),
    }
    let cancelled = false
    remoteService
      .pushState(session, payload)
      .catch(() => undefined)
      .finally(() => {
        // Sem ação extra: a publicação é best-effort (o iPad também lê o estado
        // direto do banco na próxima troca de slide).
      })
    return () => {
      cancelled = true
    }
  }, [session, projectId, slideIndex, slideCount])
}

export default useRemoteStudioState
