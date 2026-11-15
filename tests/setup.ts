/**
 * Setup global do Vitest (jsdom).
 * Os testes usam dublês de persistência/gravadores, então nada aqui precisa
 * de IndexedDB real — mas os matchers do jest-dom são registrados e o DOM é
 * limpo entre os testes para que cada cenário comece isolado.
 */
import { expect, afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import * as matchers from '@testing-library/jest-dom/matchers'

expect.extend(matchers)

afterEach(() => {
  cleanup()
})
