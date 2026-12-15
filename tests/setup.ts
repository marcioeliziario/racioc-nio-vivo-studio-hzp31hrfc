import 'fake-indexeddb/auto'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
afterEach(() => cleanup())
/**
 * Setup global do Vitest (jsdom).
 * Nada de dependências externas: o projeto não pode instalar pacotes de teste
 * (package.json protegido), então o setup é mínimo.
 */
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

export {}
