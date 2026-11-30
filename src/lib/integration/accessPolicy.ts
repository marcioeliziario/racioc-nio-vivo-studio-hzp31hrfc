/**
 * Contrato compartilhado Raciocínio Vivo Club / Studio (v1).
 * Projeção de interface apenas: permissões e licenças precisam ser
 * verificadas novamente por um backend confiável em TODAS as operações.
 * Não importar informações de localStorage, query strings ou claims
 * criadas pelo cliente como se fossem grants autenticados.
 */
export type RvProduct = 'club' | 'studio'
export type RvEntitlementStatus = 'active' | 'trialing' | 'expired' | 'revoked' | 'suspended'
export type RvLicenseSource = 'club_subscription' | 'studio_subscription' | 'admin_grant'

export interface RvEntitlement {
  product: RvProduct
  source: RvLicenseSource
  status: RvEntitlementStatus
  /** Identidade canônica, definida pelo serviço de contas e não pelo navegador. */
  subjectId: string
  /** Organização de que o usuário é membro, quando a licença for organizacional. */
  organizationId: string | null
  /** ISO 8601 UTC ou null quando a concessão não tem vencimento. */
  expiresAt: string | null
}

export interface RvStudioAccess {
  allowed: boolean
  includedWithClub: boolean
  standalone: boolean
  reason: 'club' | 'studio' | 'both' | 'missing' | 'invalid'
}

export interface RvAccessContext {
  subjectId: string
  organizationId: string | null
}

/**
 * Regra comercial: licença ativa de PRODUTOR do Club inclui Studio;
 * Studio avulso não concede Club. Não concede acesso a compradores/alunos.
 *
 * IMPORTANTE: usar somente com grants previamente validados pelo servidor
 * (assinatura, identidade, vínculo organizacional e revogação).
 */
export function resolveStudioAccess(
  context: RvAccessContext,
  entitlements: readonly RvEntitlement[],
  now: Date = new Date(),
): RvStudioAccess {
  const timestamp = now.getTime()
  if (!context.subjectId.trim() || !Number.isFinite(timestamp)) {
    return { allowed: false, includedWithClub: false, standalone: false, reason: 'invalid' }
  }

  const valid = (entry: RvEntitlement): boolean => {
    if (entry.subjectId !== context.subjectId) return false
    if (entry.organizationId !== context.organizationId) return false
    if (entry.status !== 'active' && entry.status !== 'trialing') return false
    if (entry.expiresAt !== null) {
      const expires = Date.parse(entry.expiresAt)
      if (!Number.isFinite(expires) || expires <= timestamp) return false
    }
    if (entry.product === 'club') return entry.source === 'club_subscription' || entry.source === 'admin_grant'
    return entry.product === 'studio' &&
      (entry.source === 'studio_subscription' || entry.source === 'admin_grant')
  }

  const includedWithClub = entitlements.some((e) => e.product === 'club' && valid(e))
  const standalone = entitlements.some((e) => e.product === 'studio' && valid(e))
  return {
    allowed: includedWithClub || standalone,
    includedWithClub,
    standalone,
    reason: includedWithClub && standalone ? 'both' : includedWithClub ? 'club' : standalone ? 'studio' : 'missing',
  }
}

/** Nunca conceder funcionalidades de vendas com uma licença Studio avulsa. */
export function hasClubProducerAccess(
  context: RvAccessContext,
  entitlements: readonly RvEntitlement[],
  now: Date = new Date(),
): boolean {
  return resolveStudioAccess(context, entitlements, now).includedWithClub
}
