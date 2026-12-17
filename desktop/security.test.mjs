import {test} from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import {trusted,localPath,mayCapture,permittedRequest,CSP} from './security.mjs'
const root=path.resolve('/example/dist')
test('only the local application origin and known routes/assets are served',()=>{
  assert.equal(trusted('rvstudio://app/biblioteca'),true)
  assert.equal(trusted('https://app/'),false)
  assert.equal(trusted('rvstudio://app.evil/'),false)
  assert.equal(trusted('rvstudio://user@app/'),false)
  assert.equal(localPath('rvstudio://app/estudio/abc-1',root),path.join(root,'desktop.html'))
  assert.equal(localPath('rvstudio://app/assets/index-a.js',root),path.join(root,'assets/index-a.js'))
  for(const url of ['rvstudio://app/assets/%2e%2e%2fsecret','rvstudio://app/assets/%5csecret','rvstudio://app/package.json','https://evil.test/assets/app.js'])assert.equal(localPath(url,root),null)
})
test('primary camera/microphone only; remote navigation, screen and filesystem denied',()=>{
  const request={permission:'media',url:'rvstudio://app/estudio/test',mainFrame:true,primary:true,types:['audio','video']}
  assert.equal(mayCapture(request),true)
  for(const patch of [{permission:'display-capture'},{primary:false},{mainFrame:false},{url:'https://evil.test'},{types:[]},{types:['unknown']}])assert.equal(mayCapture({...request,...patch}),false)
  assert.equal(permittedRequest('https://fonts.googleapis.com/x'),false)
  assert.equal(permittedRequest('file:///etc/passwd'),false)
  assert.equal(permittedRequest('blob:rvstudio://app/abc'),true)
  assert.match(CSP,/connect-src 'none'/)
})
