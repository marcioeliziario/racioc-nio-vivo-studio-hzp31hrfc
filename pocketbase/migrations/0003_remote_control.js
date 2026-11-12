/**
 * 0003 — Controle remoto por iPad (v0.0.6A.1).
 * Coleções remote_sessions e remote_commands: pareamento temporário via
 * código de uso único e comandos (ex. avançar slide) sincronizados pelo
 * PocketBase, sempre ligados ao dono do projeto.
 */
migrate(
  (app) => {
    const sessions = new Collection({
      name: 'remote_sessions',
      type: 'base',
      listRule:
        "@request.auth.id != '' && (owner = @request.auth.id || controller = @request.auth.id)",
      viewRule:
        "@request.auth.id != '' && (owner = @request.auth.id || controller = @request.auth.id)",
      // A sessão nasce no Mac (dono do projeto); o iPad não cria registros.
      createRule: "@request.auth.id != '' && owner = @request.auth.id",
      // Dono aprova/revoga/expira; controlador aprovado marca a si como conectado.
      updateRule:
        "@request.auth.id != '' && (owner = @request.auth.id || (controller = @request.auth.id && status = 'aprovada'))",
      deleteRule: "@request.auth.id != '' && owner = @request.auth.id",
      fields: [
        {
          name: 'owner',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          // Preenchido quando o iPad pareia — antes disso a sessão só é vista pelo dono.
          name: 'controller',
          type: 'relation',
          required: false,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'project',
          type: 'relation',
          required: false,
          collectionId: app.findCollectionByNameOrId('studio_projects').id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          // Código de pareamento de uso único, exibido no Mac e digitado no iPad.
          name: 'pairing_code',
          type: 'text',
          required: true,
          min: 6,
          max: 12,
          pattern: '^[0-9]+$',
        },
        {
          // Identificador opaco para o QR Code (sem credenciais permanentes).
          name: 'session_key',
          type: 'text',
          required: true,
          min: 16,
          max: 64,
          autogeneratePattern: '[a-zA-Z0-9]{32}',
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['aguardando', 'aprovada', 'revogada', 'expirada'],
          maxSelect: 1,
        },
        {
          name: 'device_label',
          type: 'text',
          required: false,
          max: 120,
        },
        {
          name: 'expires_at',
          type: 'date',
          required: true,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_remote_sessions_code ON remote_sessions (pairing_code)',
        'CREATE UNIQUE INDEX idx_remote_sessions_key ON remote_sessions (session_key)',
        'CREATE INDEX idx_remote_sessions_owner ON remote_sessions (owner, updated DESC)',
      ],
    })
    app.save(sessions)

    const commands = new Collection({
      name: 'remote_commands',
      type: 'base',
      listRule:
        "@request.auth.id != '' && (owner = @request.auth.id || session.controller = @request.auth.id)",
      viewRule:
        "@request.auth.id != '' && (owner = @request.auth.id || session.controller = @request.auth.id)",
      // Somente o controlador aprovado cria comandos; o dono registra a execução.
      createRule:
        "@request.auth.id != '' && controller = @request.auth.id && session.status = 'aprovada' && session.controller = @request.auth.id",
      updateRule:
        "@request.auth.id != '' && (owner = @request.auth.id || controller = @request.auth.id)",
      deleteRule: null,
      fields: [
        {
          name: 'session',
          type: 'relation',
          required: true,
          collectionId: app.findCollectionByNameOrId('remote_sessions').id,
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
        {
          name: 'controller',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          // UUID gerado no iPad; índice único garante idempotência.
          name: 'client_id',
          type: 'text',
          required: true,
          min: 8,
          max: 64,
        },
        {
          name: 'seq',
          type: 'number',
          required: false,
          onlyInt: true,
          min: 0,
        },
        {
          name: 'type',
          type: 'select',
          required: true,
          values: ['avancar_slide', 'voltar_slide'],
          maxSelect: 1,
        },
        { name: 'payload', type: 'json', required: false, maxSize: 2000 },
        {
          name: 'executed',
          type: 'bool',
          required: false,
        },
        {
          name: 'executed_at',
          type: 'date',
          required: false,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_remote_commands_client ON remote_commands (client_id)',
        'CREATE INDEX idx_remote_commands_session ON remote_commands (session, seq)',
      ],
    })
    app.save(commands)
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('remote_commands'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('remote_sessions'))
    } catch (_) {}
  },
)
