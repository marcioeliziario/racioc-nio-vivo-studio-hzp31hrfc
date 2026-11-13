//
// 0007: coleção para marcar o progresso das tarefas de e-mail do Studio
// (envio de teste via Resend, troca de e-mail do professor e redefinição de
// senha). Somente superuser; sem regras para o app.
//
migrate(
  (app) => {
    const collection = new Collection({
      name: 'studio_email_state',
      type: 'base',
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'key', type: 'text', required: true },
        { name: 'detail', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_studio_email_state_key ON studio_email_state (key)'],
    })
    app.save(collection) // eslint-disable-line
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('studio_email_state'))
  },
)
