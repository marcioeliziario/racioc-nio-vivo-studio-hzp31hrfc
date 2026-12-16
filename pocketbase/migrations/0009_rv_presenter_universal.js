/**
 * Independent same-account presentation control. Does not change remote_sessions,
 * remote_commands, any existing record, or project/asset storage.
 */
migrate((app) => {
  const scoped = "@request.auth.id != '' && owner = @request.auth.id"
  const install = (config) => {
    let existing
    try { existing=app.findCollectionByNameOrId(config.name) } catch (_) {}
    if(existing) {
      // Re-apply after a non-destructive rollback; reject unexpected active collections.
      if(existing.listRule!==null || existing.viewRule!==null || existing.createRule!==null || existing.updateRule!==null) throw new Error('Presenter collection already active: '+config.name)
      for(const rule of ['listRule','viewRule','createRule','updateRule','deleteRule']) existing[rule]=config[rule]
      app.save(existing)
      return existing
    }
    const collection=new Collection(config)
    app.save(collection)
    return collection
  }
  const sessions = install({
    name: 'rv_presenter_sessions', type:'base',
    listRule:scoped, viewRule:scoped,
    createRule:"@request.auth.id != '' && @request.body.owner = @request.auth.id && @request.body.status = 'waiting' && @request.body.device_id = ''",
    updateRule:scoped+" && @request.body.owner:isset = false && @request.body.pairing_code:isset = false && @request.body.session_key:isset = false && ("+
      "(status = 'waiting' && expires_at > @now && @request.body.status = 'requested' && @request.body.device_id != '' && @request.body.expires_at:isset = false && @request.body.heartbeat_at:isset = false && @request.body.presenter_state:isset = false) || "+
      "(status = 'requested' && expires_at > @now && @request.body.status = 'approved' && @request.body.device_id:isset = false && @request.body.device_label:isset = false) || "+
      "(@request.body.status = 'revoked' && @request.body.device_id:isset = false && @request.body.device_label:isset = false && @request.body.expires_at:isset = false && @request.body.heartbeat_at:isset = false && @request.body.presenter_state:isset = false) || "+
      "(status = 'approved' && expires_at > @now && @request.body.status:isset = false && @request.body.device_id:isset = false && @request.body.device_label:isset = false && @request.body.expires_at:isset = false))",
    deleteRule:null,
    fields:[
      {name:'owner',type:'relation',collectionId:'_pb_users_auth_',required:true,maxSelect:1,cascadeDelete:true},
      {name:'pairing_code',type:'text',required:true,min:6,max:6,pattern:'^[0-9]{6}$'},
      {name:'session_key',type:'text',required:true,min:36,max:36},
      {name:'status',type:'select',required:true,maxSelect:1,values:['waiting','requested','approved','revoked']},
      {name:'device_id',type:'text',max:36},
      {name:'device_label',type:'text',max:80},
      {name:'expires_at',type:'date',required:true},
      {name:'heartbeat_at',type:'date',required:true},
      {name:'presenter_state',type:'json',maxSize:500},
      {name:'created',type:'autodate',onCreate:true,onUpdate:false},
      {name:'updated',type:'autodate',onCreate:true,onUpdate:true},
    ],
    indexes:[
      "CREATE UNIQUE INDEX idx_rv_presenter_key ON rv_presenter_sessions(session_key)",
      "CREATE UNIQUE INDEX idx_rv_presenter_lookup ON rv_presenter_sessions(owner,pairing_code) WHERE status = 'waiting'",
    ],
  })
  install({
    name:'rv_presenter_commands',type:'base',
    listRule:scoped+' && session.owner = @request.auth.id',
    viewRule:scoped+' && session.owner = @request.auth.id',
    createRule:"@request.auth.id != '' && @request.body.owner = @request.auth.id && session.owner = @request.auth.id && session.status = 'approved' && session.expires_at > @now && session.device_id != '' && @request.body.device_id = session.device_id && @request.body.executed = false",
    updateRule:scoped+" && session.owner = @request.auth.id && executed = false && @request.body.executed = true && @request.body.owner:isset = false && @request.body.session:isset = false && @request.body.device_id:isset = false && @request.body.nonce:isset = false && @request.body.type:isset = false && @request.body.issued_at:isset = false",
    deleteRule:null,
    fields:[
      {name:'owner',type:'relation',collectionId:'_pb_users_auth_',required:true,maxSelect:1,cascadeDelete:true},
      {name:'session',type:'relation',collectionId:sessions.id,required:true,maxSelect:1,cascadeDelete:true},
      {name:'device_id',type:'text',required:true,min:36,max:36},
      {name:'nonce',type:'text',required:true,min:36,max:36},
      {name:'type',type:'select',required:true,maxSelect:1,values:['advance','previous','next','reveal','hide']},
      {name:'issued_at',type:'date',required:true},
      {name:'executed',type:'bool'},
      {name:'created',type:'autodate',onCreate:true,onUpdate:false},
      {name:'updated',type:'autodate',onCreate:true,onUpdate:true},
    ],
    indexes:[
      'CREATE UNIQUE INDEX idx_rv_presenter_nonce ON rv_presenter_commands(session,nonce)',
      'CREATE INDEX idx_rv_presenter_pending ON rv_presenter_commands(session,executed,issued_at)',
    ],
  })
}, (app) => {
  // Disable access instead of deleting pairing/command records. No existing data loss.
  for (const name of ['rv_presenter_commands','rv_presenter_sessions']) {
    const collection=app.findCollectionByNameOrId(name)
    collection.listRule=null; collection.viewRule=null; collection.createRule=null; collection.updateRule=null; collection.deleteRule=null
    app.save(collection)
  }
})
