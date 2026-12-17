import path from 'node:path'
export const APP_URL='rvstudio://app/'
export const CSP="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob: data:; font-src 'self' data:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'none'"
export function trusted(url){
  try{const u=new URL(url);return u.protocol==='rvstudio:'&&u.hostname==='app'&&!u.port&&!u.username&&!u.password}catch{return false}
}
export function localPath(url,root){
  if(!trusted(url))return null
  let name
  try{name=decodeURIComponent(new URL(url).pathname)}catch{return null}
  if(name.includes('\\')||name.includes('\0')||name.split('/').some(part=>part==='..'||part==='.'))return null
  if(/^\/(?:biblioteca|apresentacoes|configuracoes|estudio\/[-\w]+)?\/?$/.test(name))name='/desktop.html'
  if(name!=='/desktop.html'&&!/^\/assets\/[\w.-]+$/.test(name))return null
  const target=path.resolve(root,'.'+name)
  return target.startsWith(path.resolve(root)+path.sep)?target:null
}
export function mayCapture({permission,url,mainFrame,primary,types}){
  return permission==='media'&&primary&&mainFrame===true&&trusted(url)&&Array.isArray(types)&&types.length>0&&types.every(t=>t==='audio'||t==='video')
}
export function permittedRequest(url){
  return trusted(url)||url.startsWith('blob:rvstudio://app/')||url.startsWith('data:')||url==='about:blank'
}
