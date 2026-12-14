// Fase preparatória do licenciamento Raciocínio Vivo Club / Studio.
// Coleções internas: nenhum cliente comum pode listar, ler, criar, editar ou excluir.
// Não concede licenças e NÃO vincula usuários existentes automaticamente.
migrate(
  (app) => {
    const subjects = new Collection({
      name: 'rv_subject_links',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'local_user', type: 'relation', collectionId: '_pb_users_auth_', maxSelect: 1, required: true },
        { name: 'subject_id', type: 'text', required: true, min: 1, max: 128 },
        { name: 'organization_id', type: 'text', max: 128 },
        { name: 'verified_at', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_rv_subject_links_user ON rv_subject_links (local_user)',
        'CREATE INDEX idx_rv_subject_links_subject ON rv_subject_links (subject_id, organization_id)',
      ],
    })
    app.save(subjects)

    const entitlements = new Collection({
      name: 'rv_entitlements',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'subject_id', type: 'text', required: true, min: 1, max: 128 },
        { name: 'organization_id', type: 'text', max: 128 },
        { name: 'product', type: 'select', required: true, values: ['club', 'studio'], maxSelect: 1 },
        { name: 'source', type: 'select', required: true, values: ['club_subscription', 'studio_subscription', 'admin_grant'], maxSelect: 1 },
        { name: 'status', type: 'select', required: true, values: ['active', 'trialing', 'expired', 'revoked', 'suspended'], maxSelect: 1 },
        { name: 'expires_at', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_rv_entitlements_scope ON rv_entitlements (subject_id, organization_id, product, status)',
      ],
    })
    app.save(entitlements)
  },
  (app) => {
    // Rollback destinado somente a ambientes descartáveis e sem vínculos reais.
    app.delete(app.findCollectionByNameOrId('rv_entitlements'))
    app.delete(app.findCollectionByNameOrId('rv_subject_links'))
  },
)
