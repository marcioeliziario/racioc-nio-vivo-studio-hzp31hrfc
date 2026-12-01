import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const root=resolve(new URL('../../', import.meta.url).pathname)
const sourceRoot=join(root,'src')
const risky=[
  /(?:^|['"\s])node:crypto(?:['"\s]|$)/,
  /\bRV_BRIDGE_KEY\b/,
  /from\s*['"][^'"]*backend\/licensing\//,
  /import\s*\(\s*['"][^'"]*backend\/licensing\//
]
function files(dir){
  if(!existsSync(dir))return []
  return readdirSync(dir).flatMap(name=>{
    const path=join(dir,name)
    return statSync(path).isDirectory()?files(path):/\.[cm]?[jt]sx?$/.test(name)?[path]:[]
  })
}

test('frontend cannot import licensing HMAC secrets or server-only modules',()=>{
  const violations=[]
  for(const path of files(sourceRoot)){
    const code=readFileSync(path,'utf8')
    if(risky.some(pattern=>pattern.test(code))){
      violations.push(relative(root,path))
    }
  }
  assert.deepEqual(violations,[],'Arquivos frontend contendo segredo ou módulos de backend: '+violations.join(', '))
})
