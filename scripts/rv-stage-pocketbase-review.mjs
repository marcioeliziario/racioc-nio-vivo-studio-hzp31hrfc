#!/usr/bin/env node
// Stages PocketBase files for OFFLINE REVIEW in a disposable environment.
// Never writes to GoSkip, connects to a DB, imports credentials, or performs deploy.
import {existsSync, readdirSync, readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {resolve, join, dirname} from 'node:path'
import {createHash} from 'node:crypto'
const root=resolve(import.meta.dirname,'..')
const opts=new Set(process.argv.slice(2))
if(!opts.has('--disposable-review-only') || opts.has('--deploy') || opts.has('--production')){
  console.error('Use --disposable-review-only; production/deploy are unsupported')
  process.exit(2)
}
const output=join(root,'.rv-pocketbase-review')
const conf={club:{
  migrations:['0021_rv_identity_and_entitlements.js','0022_rv_subscription_ledger.js','0023_rv_subscription_bindings.js'],
  hooks:['rv_access.js','rv_verified_ledger.js']
},studio:{
  migrations:['0009_rv_identity_and_entitlements.js'],
  hooks:['rv_access.js','rv_studio_gate.js','rv_studio_files.js']
}}
const app=existsSync(join(root,'pocketbase/migrations/0023_rv_subscription_bindings.js'))?'club':'studio'
const choices=conf[app]
const sourceBase=join(root,'pocketbase')
const required=[
  ...choices.migrations.map(name=>({src:join(sourceBase,'migrations',name),dest:join(output,'REVIEW_ONLY_migrations',name)})),
  ...choices.hooks.map(name=>({src:join(sourceBase,'hooks',name),dest:join(output,'REVIEW_ONLY_hooks',name === 'rv_verified_ledger.js' ? name : name.replace(/\.js$/,'.pb.js'))}))
]
const missing=required.filter(item=>!existsSync(item.src))
if(missing.length) {
  console.error('Missing required source files:\n'+missing.map(x=>x.src).join('\n'))
  process.exit(1)
}
if(existsSync(output)) {
  console.error('Review output already exists. Refusing overwrite: '+output)
  process.exit(1)
}
const manifest={app,generatedAt:new Date().toISOString(),kind:'NOT_DEPLOYABLE_REVIEW_ONLY',files:[],warnings:[
  'NOT DEPLOYED; review directories intentionally do not match executable pb_hooks/pb_migrations',
  'Manual PocketBase compatibility and existing migration history verification required',
  'Studio license gates DENY users not provisioned; DO NOT enable until identity migration and rollback rehearsal',
  'Club rv_verified_ledger.js is a CommonJS helper, NOT a standalone executable hook',
  'Backend bridgeProtocol.mjs requires Node and cannot run inside PocketBase Goja',
  'Do not sync production without approved backup/restore and isolated acceptance tests'
]}
for(const item of required){
  const bytes=readFileSync(item.src)
  if(bytes.includes(Buffer.from('node:crypto')) || bytes.includes(Buffer.from('VITE_BRIDGE_KEY'))){
    throw Error('Forbidden runtime secret import in PocketBase candidate: '+item.src)
  }
  mkdirSync(dirname(item.dest),{recursive:true})
  writeFileSync(item.dest,bytes,{flag:'wx'})
  manifest.files.push({
    source:item.src.slice(root.length+1),
    staged:item.dest.slice(root.length+1),
    bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')
  })
}
writeFileSync(join(output,'MANIFEST.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'})
console.log('Prepared offline review only: '+output)
console.log(JSON.stringify({app,count:manifest.files.length,warnings:manifest.warnings.length},null,2))
