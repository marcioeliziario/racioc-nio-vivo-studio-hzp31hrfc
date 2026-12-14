import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveStudioAccess, hasClubProducerAccess } from '../../src/lib/integration/accessPolicy.ts'

const now = new Date('2026-12-01T12:00:00.000Z')
const self = { subjectId: 'producer-a', organizationId: 'org-a' }
const grant = (data = {}) => ({
  product: 'club',
  source: 'club_subscription',
  status: 'active',
  subjectId: self.subjectId,
  organizationId: self.organizationId,
  expiresAt: '2026-12-31T00:00:00.000Z',
  ...data,
})

test('Club de produtor válido inclui Studio sem contratação avulsa', () => {
  const result = resolveStudioAccess(self, [grant()], now)
  assert.deepEqual(result, { allowed: true, includedWithClub: true, standalone: false, reason: 'club' })
  assert.equal(hasClubProducerAccess(self, [grant()], now), true)
})

test('Studio avulso permite Studio, mas nunca dá Club', () => {
  const entitlements = [grant({ product: 'studio', source: 'studio_subscription' })]
  assert.deepEqual(resolveStudioAccess(self, entitlements, now), {
    allowed: true, includedWithClub: false, standalone: true, reason: 'studio',
  })
  assert.equal(hasClubProducerAccess(self, entitlements, now), false)
})

test('Club e Studio juntos são reconhecidos sem criar direito duplicado', () => {
  const entitlements = [grant(), grant({ product: 'studio', source: 'studio_subscription' })]
  assert.equal(resolveStudioAccess(self, entitlements, now).reason, 'both')
})

test('Aluno com matrícula, mas sem entitlement de produtor, não recebe Studio', () => {
  assert.equal(resolveStudioAccess({ subjectId: 'student-a', organizationId: null }, [], now).allowed, false)
})

test('Recusa concessão de outro usuário', () => {
  assert.equal(resolveStudioAccess({ ...self, subjectId: 'producer-b' }, [grant()], now).allowed, false)
})

test('Recusa concessão de outra organização', () => {
  assert.equal(resolveStudioAccess({ ...self, organizationId: 'org-b' }, [grant()], now).allowed, false)
})

test('Revogado, suspenso e expirado são bloqueados', () => {
  for (const status of ['revoked', 'suspended', 'expired']) {
    assert.equal(resolveStudioAccess(self, [grant({ status })], now).allowed, false)
  }
})

test('Expiração exata já nega acesso, sem período de graça implícito', () => {
  assert.equal(resolveStudioAccess(self, [grant({ expiresAt: now.toISOString() })], now).allowed, false)
})

test('Data de expiração inválida nega acesso', () => {
  assert.equal(resolveStudioAccess(self, [grant({ expiresAt: 'invalido' })], now).allowed, false)
})

test('Trial válido é aceito somente com concessão de origem correta', () => {
  assert.equal(resolveStudioAccess(self, [grant({ status: 'trialing' })], now).allowed, true)
  assert.equal(resolveStudioAccess(self, [grant({ source: 'studio_subscription' })], now).allowed, false)
  assert.equal(resolveStudioAccess(self, [grant({ product: 'studio', source: 'club_subscription' })], now).allowed, false)
})

test('Se Club vence mas há Studio avulso, Studio continua e Club é negado', () => {
  const grants = [grant({ expiresAt: '2026-11-30T00:00:00Z' }),
    grant({ product: 'studio', source: 'studio_subscription' })]
  assert.equal(resolveStudioAccess(self, grants, now).reason, 'studio')
  assert.equal(hasClubProducerAccess(self, grants, now), false)
})

test('Identidade em branco e relógio inválido negam acesso', () => {
  assert.equal(resolveStudioAccess({ subjectId: '', organizationId: null }, [grant()], now).allowed, false)
  assert.equal(resolveStudioAccess(self, [grant()], new Date('invalid')).allowed, false)
})
