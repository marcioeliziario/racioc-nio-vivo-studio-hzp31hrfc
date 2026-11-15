/*
 * Config do Vitest (P-15.1). Mantida separada do vite.config.ts (protegido
 * pelo dono do projeto) replicando o essencial: alias '@' -> src e o plugin
 * react. Ambiente jsdom para os testes de navegação (useBlocker + diálogo).
 *
 * Requisito para rodar: `pnpm add -D vitest jsdom @testing-library/react
 * @testing-library/dom @testing-library/jest-dom` (o package.json é protegido
 * e não pode ser alterado pelo assistente). Depois: `pnpm vitest run`.
 */
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: '@',
        replacement: path.resolve(__dirname, './src'),
      },
      ri,
    ],
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.{test,spec}.{ts,tsx}'],
  },
})
