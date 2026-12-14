import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, cpSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join, dirname} from 'node:path'
import {spawnSync} from 'node:child_process'
const original=new URL('../../scripts/rv-stage-pocketbase-review.mjs',import.meta.url).pathname
function setup(club){
  const dir=mkdtempSync(join(tmpdir(),'rv-pb-stage-'))
  mkdirSync(join(dir,'scripts'),{recursive:true})
  cpSync(original,join(dir,'scripts','rv-stage-pocketbase-review.mjs'))
  const migrations=club?['0021_rv_identity_and_entitlements.js','0022_rv_subscription_ledger.js','0023_rv_subscription_bindings.js']:['0009_rv_identity_and_entitlements.js']
  const hooks=club?['rv_access.js','rv_verified_ledger.js']:['rv_access.js','rv_studio_gate.js','rv_studio_files.js']
  for(const [group,names] of [['migrations',migrations],['hooks',hooks]]){
    for(const name of names) {
      const path=join(dir,'pocketbase',group,name)
      mkdirSync(dirname(path),{recursive:true})
      writeFileSync(path,'// disposable fixture '+name+'\n')
    }
  }
  return dir
}
function run(dir,...args) {
  return spawnSync(process.execPath,[join(dir,'scripts','rv-stage-pocketbase-review.mjs'),...args],{
    cwd:dir,encoding:'utf8',timeout:10000
  })
}
for (const isClub of [true,false]) {
  test((isClub?'Club':'Studio')+' stages all necessary files without production side effects',()=>{
    const dir=setup(isClub)
    try {
      assert.notEqual(run(dir).status,0,'requires explicit disposable flag')
      assert.notEqual(run(dir,'--production','--disposable-review-only').status,0)
      const r=run(dir,'--disposable-review-only')
      assert.equal(r.status,0,r.stderr)
      const stage=join(dir,'.rv-pocketbase-review')
      const m=JSON.parse(readFileSync(join(stage,'MANIFEST.json'),'utf8'))
      assert.equal(m.kind,'NOT_DEPLOYABLE_REVIEW_ONLY')
      assert.equal(m.app,isClub?'club':'studio')
      assert.equal(m.files.length,isClub?5:4)
      assert.ok(m.files.every(x=>/^[0-9a-f]{64}$/.test(x.sha256)))
      if(isClub){
        assert.ok(existsSync(join(stage,'REVIEW_ONLY_hooks','rv_verified_ledger.js')))
        assert.equal(existsSync(join(stage,'REVIEW_ONLY_hooks','rv_verified_ledger.pb.js')),false)
      }
      assert.notEqual(run(dir,'--disposable-review-only').status,0,'must not overwrite prior review')
    }finally{rmSync(dir,{recursive:true,force:true})}
  })
}
