/**
 * Guarda de navegação do Estúdio (P-15.1).
 * Intercepta:
 *   1. navegação interna do react-router (via useBlocker do data router)
 *   2. navegação externa / fechar aba / recarregar (via beforeunload)
 * 3. volta do navegador (popstate) — coberto também por useBlocker
 *
 * A proteção contra fechar/recarregar depende do navegador: mostramos o aviso
 * nativo quando possível, mas não prometemos que ele seja bloqueável em 100%.
 *
 * NOTA: useBlocker exige react-router@6.7+ com data router (createBrowserRouter).
 * O App.tsx foi migrado para createBrowserRouter/createRoutesFromElements, ver App.tsx.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useBlocker } from 'react-router-dom'

export interface NavigationGuardResult {
  /** true se existe um bloqueio pendente aguardando decisão do usuário */
  pending: boolean
  /** confirma a saída (libera a navegação) */
  confirm: () => void
  /** cancela a saída (mantém a gravação) */
  cancel: () => void
}

export const useNavigationGuard = (shouldBlock: boolean): NavigationGuardResult => {
  const [pending, setPending] = useState(false)
  const blocker = useBlocker(shouldBlock)

  useEffect(() => {
    if (blocker.state === 'blocked') {
      setPending(true)
    } else if (blocker.state === 'unblocked') {
      setPending(false)
    }
  }, [blocker.state])

  const confirm = useCallback(() => {
    if (blocker.state === 'blocked') {
      blocker.proceed()
    }
    setPending(false)
  }, [blocker])

  const cancel = useCallback(() => {
    if (blocker.state === 'blocked') {
      blocker.reset()
    }
    setPending(false)
  }, [blocker])

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!shouldBlock) return
      // Aviso nativo do navegador (fechar/recarregar a aba). Nem todos os
      // navegadores exibem a mensagem customizada; a decisão final é deles.
      event.preventDefault()
      event.returnValue = ''
      return ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [shouldBlock])

  return { pending, confirm, cancel }
}
