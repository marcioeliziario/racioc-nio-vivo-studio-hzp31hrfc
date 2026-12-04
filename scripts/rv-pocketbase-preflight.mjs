#!/usr/bin/env node
// Offline/read-only deployment preflight. Does NOT touch GoSkip, PocketBase or secrets.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const root=resolve(import.meta.dirname,'..')
const isStrict=process.argv.includes('--strict')
const list=(path)=>existsSync(path)?readdirSync(path).filter(x=>!x.startsWith('.')):[]
const configured=join(root,'pocketbase')
const hooks=list(join(configured,'hooks')).filter(x=>x.endsWith('.js'))
const migrations=list(join(configured,'migrations')).filter(x=>x.endsWith('.js'))
const standardHooks=list(join(root,'pb_hooks')).filter(x=>x.endsWith('.pb.js'))
const standardMigrations=list(join(root,'pb_migrations')).filter(x=>x.endsWith('.js'))
const issues=[]
const notes=[]
if (!existsSync(join(root,'.skip.config.json'))) issues.push('Skip configuration not found')
if (!hooks.length) issues.push('No source hook files under pocketbase/hooks')
if (!migrations.length) issues.push('No migration files under pocketbase/migrations')
if (!standardHooks.length) issues.push('No hooks in standard pb_hooks/*.pb.js')
if (!standardMigrations.length) issues.push('No migrations in standard pb_migrations/')
if (hooks.some(x=>!x.endsWith('.pb.js'))) {
  notes.push('Source hooks are .js, not .pb.js. Requires demonstrated GoSkip packaging/mapping')
}
notes.push('This check cannot prove a deployed hook, schema, runtime version, backup or egress')
notes.push('Do not run migrations on production without rollback rehearsal and explicit approval')
const report={
  project:JSON.parse(readFileSync(join(root,'package.json'),'utf8')).name,
  sourceHooks:hooks.length,sourceMigrations:migrations.length,
  standardHooks:standardHooks.length,standardMigrations:standardMigrations.length,
  deploymentMappingVerified:false,backendRuntimeVerified:false,
  decision:'NO_GO_UNTIL_SKIP_MAPPING_AND_DISPOSABLE_POCKETBASE_TEST',
  blockers:issues,notes,
}
console.log(JSON.stringify(report,null,2))
if (isStrict && issues.length) process.exitCode=1
