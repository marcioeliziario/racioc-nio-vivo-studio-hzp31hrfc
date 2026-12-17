// @vitest-environment node
import { describe,expect,it,vi } from 'vitest'
import { saveTake,getTakeBlob,deleteTake,listTakes } from '@/lib/studio/localTakes'
const take={id:'desktop-tx-test',projectId:'desktop-demo',aspect:'16:9' as const,filename:'teste.webm',mimeType:'video/webm',bytes:3,durationMs:100,createdAt:1,blob:new Blob(['sim'],{type:'video/webm'})}
describe('local takes transaction commit',()=>{
  it('waits for a committed write before reporting success and removes on committed delete',async()=>{
    await saveTake(take)
    expect((await listTakes(take.projectId))[0]?.id).toBe(take.id)
    expect((await getTakeBlob(take.id))?.size).toBe(3)
    await deleteTake(take.id);expect(await getTakeBlob(take.id)).toBeNull()
  })
  it('reports an aborted write rather than treating the request as saved',async()=>{
    const real=IDBObjectStore.prototype.put
    const spy=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(value,key){
      const req=real.call(this,value,key)
      req.addEventListener('success',()=>this.transaction.abort())
      return req
    })
    try{await expect(saveTake(take)).rejects.toThrow('cancelada');expect(await getTakeBlob(take.id)).toBeNull()}finally{spy.mockRestore()}
  })
})
