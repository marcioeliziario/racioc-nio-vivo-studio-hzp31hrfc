/**
 * Setup global do Vitest (jsdom).
 * IndexedDB: os testes da finalização usam dublês de persistência, então
 * nada aqui precisa de um indexedDB falso — mas um stub evita acidentes.
 */
import { expect, afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import * as matchers from '@testing-library/jest-dom/matchers'

expect.extend(matchers)

afterEach(() => {
  cleanup()
})
