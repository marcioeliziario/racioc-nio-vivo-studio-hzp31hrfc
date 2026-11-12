migrate(
  (app) => {
    const ownerRule = "@request.auth.id != '' && owner = @request.auth.id"

    // 1. Projetos (aulas)
    const projects = new Collection({
      name: 'studio_projects',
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
        { name: 'title', type: 'text', required: true, min: 1, max: 160 },
        { name: 'description', type: 'text', max: 2000 },
        {
          name: 'status',
          type: 'select',
          values: ['rascunho', 'em_gravacao', 'gravado', 'publicado'],
          maxSelect: 1,
        },
        // Texto do teleprompter
        { name: 'prompt_text', type: 'text', max: 20000 },
        // Enquadramentos independentes 16:9 / 9:16, teleprompter e preferências
        { name: 'config', type: 'json', maxSize: 200000 },
        {
          name: 'thumbnail',
          type: 'file',
          maxSelect: 1,
          maxSize: 5242880,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        },
        { name: 'last_opened', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_studio_projects_owner ON studio_projects (owner, updated DESC)'],
    })
    app.save(projects)

    // 2. Slides da apresentação (imagens e páginas de PDF)
    const slides = new Collection({
      name: 'studio_slides',
      type: 'base',
      listRule: ownerRule,
      viewRule: ownerRule,
      createRule: "@request.auth.id != '' && owner = @request.auth.id",
      updateRule: ownerRule,
      deleteRule: ownerRule,
      fields: [
        {
          name: 'project',
          type: 'relation',
          required: true,
          collectionId: projects.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'owner',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'position', type: 'number', onlyInt: true, min: 0 },
        { name: 'title', type: 'text', max: 160 },
        { name: 'notes', type: 'text', max: 4000 },
        {
          name: 'image',
          type: 'file',
          maxSelect: 1,
          maxSize: 10485760,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        },
        {
          name: 'kind',
          type: 'select',
          values: ['imagem', 'pdf', 'tela'],
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_studio_slides_project ON studio_slides (project, position)',
        'CREATE INDEX idx_studio_slides_owner ON studio_slides (owner)',
      ],
    })
    app.save(slides)

    // 3. Identidade visual e preferências por usuário
    const settings = new Collection({
      name: 'studio_settings',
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
        { name: 'brand_name', type: 'text', max: 80 },
        { name: 'brand_tagline', type: 'text', max: 160 },
        { name: 'primary_color', type: 'text', max: 16 },
        { name: 'accent_color', type: 'text', max: 16 },
        {
          name: 'logo',
          type: 'file',
          maxSelect: 1,
          maxSize: 2097152,
          mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
        },
        { name: 'watermark', type: 'bool' },
        { name: 'prompt_font_size', type: 'number', min: 16, max: 96 },
        { name: 'prompt_speed', type: 'number', min: 5, max: 200 },
        { name: 'prefs', type: 'json', maxSize: 100000 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_studio_settings_owner ON studio_settings (owner)'],
    })
    app.save(settings)

    // 4. Metadados das tomadas gravadas (o vídeo NUNCA é enviado: fica no navegador)
    const takes = new Collection({
      name: 'studio_takes',
      type: 'base',
      listRule: ownerRule,
      viewRule: ownerRule,
      createRule: "@request.auth.id != '' && owner = @request.auth.id",
      updateRule: ownerRule,
      deleteRule: ownerRule,
      fields: [
        {
          name: 'project',
          type: 'relation',
          required: true,
          collectionId: projects.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'owner',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'aspect', type: 'select', values: ['16:9', '9:16'], maxSelect: 1 },
        { name: 'filename', type: 'text', max: 200 },
        { name: 'mime_type', type: 'text', max: 120 },
        { name: 'bytes', type: 'number', min: 0 },
        { name: 'duration_ms', type: 'number', min: 0 },
        { name: 'note', type: 'text', max: 500 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_studio_takes_project ON studio_takes (project, created DESC)'],
    })
    app.save(takes)
  },
  (app) => {
    const names = ['studio_takes', 'studio_settings', 'studio_slides', 'studio_projects']
    for (const name of names) {
      try {
        app.delete(app.findCollectionByNameOrId(name))
      } catch (_) {}
    }
  },
)
