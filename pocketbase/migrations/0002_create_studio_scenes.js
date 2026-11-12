/// <reference path="../pb_data/types.d.ts" />
/**
 * Cria a coleção studio_scenes: modelos de cena reutilizáveis por usuário.
 * API rules idênticas às demais coleções studio_* (owner = @request.auth.id).
 */
migrate(
  (app) => {
    const ownerRule = "@request.auth.id != '' && owner = @request.auth.id"

    const scenes = new Collection({
      name: 'studio_scenes',
      type: 'base',
      listRule: ownerRule,
      viewRule: ownerRule,
      createRule: "@request.auth.id != '' && owner = @request.auth.id",
      updateRule: ownerRule,
      deleteRule: ownerRule,
      fields: [
        {
          name: 'owner',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'name', type: 'text', required: true, min: 1, max: 160 },
        // { frames: { '16:9': FrameConfig, '9:16': FrameConfig } }
        { name: 'config', type: 'json', maxSize: 200000 },
        { name: 'built_in', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_studio_scenes_owner ON studio_scenes (owner, created DESC)'],
    })
    app.save(scenes)
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('studio_scenes'))
    } catch (_) {}
  },
)
