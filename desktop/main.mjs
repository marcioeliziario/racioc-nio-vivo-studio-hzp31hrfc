import {app,BrowserWindow,protocol,session} from 'electron'
import {readFile,realpath} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {APP_URL,CSP,localPath,mayCapture,permittedRequest,trusted} from './security.mjs'
const here=path.dirname(fileURLToPath(import.meta.url))
const root=path.join(here,'dist')
const partition='persist:rv-studio-local-v1'
app.setName('Raciocínio Vivo Studio Pilot')
app.setPath('userData',path.join(app.getPath('appData'),'Raciocinio Vivo Studio Pilot'))
protocol.registerSchemesAsPrivileged([{scheme:'rvstudio',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}])
let mainWindow=null
const prefs={partition,nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,webviewTag:false}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.woff':'font/woff','.jpg':'image/jpeg'}
function protect(contents,primary){
  contents.on('will-navigate',(event,url)=>{if(!trusted(url))event.preventDefault()})
  contents.on('will-redirect',(event,url)=>{if(!trusted(url))event.preventDefault()})
  contents.on('will-attach-webview',event=>event.preventDefault())
  contents.setWindowOpenHandler(({url})=>primary&&url==='about:blank'?{action:'allow',overrideBrowserWindowOptions:{webPreferences:prefs,width:1280,height:720}}:{action:'deny'})
  contents.on('did-create-window',child=>protect(child.webContents,false))
}
async function configure(){
  const ses=session.fromPartition(partition)
  const canonicalRoot=await realpath(root)
  ses.protocol.handle('rvstudio',async req=>{
    if(req.method!=='GET'&&req.method!=='HEAD')return new Response(null,{status:405})
    const target=localPath(req.url,canonicalRoot)
    if(!target)return new Response(null,{status:404})
    try{
      const resolved=await realpath(target)
      if(!resolved.startsWith(canonicalRoot+path.sep))return new Response(null,{status:403})
      const type=mime[path.extname(resolved)]
      if(!type)return new Response(null,{status:415})
      return new Response(req.method==='HEAD'?null:await readFile(resolved),{headers:{'Content-Type':type,'Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}})
    }catch{return new Response(null,{status:404})}
  })
  ses.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!permittedRequest(details.url)}))
  const primary=wc=>Boolean(mainWindow&&wc===mainWindow.webContents)
  ses.setPermissionRequestHandler((wc,permission,callback,details)=>callback(mayCapture({permission,url:details.requestingUrl,mainFrame:details.isMainFrame,primary:primary(wc),types:details.mediaTypes})))
  ses.setPermissionCheckHandler((wc,permission,origin,details)=>mayCapture({permission,url:details.requestingUrl||origin,mainFrame:details.isMainFrame,primary:primary(wc),types:details.mediaType?[details.mediaType]:[]}))
  // Screen capture and permission types other than camera and microphone remain disabled in this QA pilot.
}
function open(){
  mainWindow=new BrowserWindow({width:1440,height:900,minWidth:900,minHeight:600,webPreferences:prefs,title:'Raciocínio Vivo Studio'})
  protect(mainWindow.webContents,true)
  mainWindow.on('closed',()=>{mainWindow=null})
  void mainWindow.loadURL(APP_URL)
}
if(!app.requestSingleInstanceLock())app.quit()
else{
  app.on('second-instance',()=>{if(mainWindow){if(mainWindow.isMinimized())mainWindow.restore();mainWindow.focus()}})
  app.whenReady().then(async()=>{await configure();open();app.on('activate',()=>{if(!mainWindow)open()})}).catch(error=>{console.error('Não foi possível abrir o piloto local:',error.message);app.quit()})
  app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()})
}
