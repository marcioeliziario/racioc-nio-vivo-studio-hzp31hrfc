#!/bin/sh
# Suíte de testes (vitest) — usado pelo run_qa e pelo desenvolvedor.
# O package.json é gerido pela plataforma (imports → devDeps auto-instaladas);
# este script garante que o vitest e as dependências de ambiente de teste
# existam antes de rodar a suíte.
set -e

# garante node_modules com vitest + jsdom + testing-library
if [ ! -d node_modules/vitest ]; then
  npm install --no-save --no-audit --no-fund vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @vitejs/plugin-react vite typescript >/dev/null 2>&1
fi

exec npx vitest run "$@"
