import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
export default defineConfig({
  plugins:[{name:'rv-offline-fonts',enforce:'pre',transform(code,id){if(id.endsWith('/src/main.css'))return code.replace(/@import url\('https:\/\/fonts\.googleapis\.com[^']+'\);/,'');return null}},react()],
  resolve:{alias:[
    {find:'@/services/studio',replacement:path.resolve(__dirname,'src/desktop/localStudio.ts')},
    {find:'@/context/StudioAuth',replacement:path.resolve(__dirname,'src/desktop/LocalAuth.tsx')},
    {find:'@/hooks/usePresenterRemoteHost',replacement:path.resolve(__dirname,'src/desktop/remoteDisabled.ts')},
    {find:'@',replacement:path.resolve(__dirname,'src')},
    {find:/zod\/v4\/core/,replacement:path.resolve(__dirname,'node_modules/zod/v4/core')},
  ]},
  define:{'import.meta.env.VITE_RV_PRESENTER_REMOTE_ENABLED':JSON.stringify('false')},
  build:{outDir:'desktop/dist',emptyOutDir:true,rollupOptions:{input:path.resolve(__dirname,'desktop.html')}},
})
