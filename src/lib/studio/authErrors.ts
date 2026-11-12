import { ClientResponseError } from 'pocketbase'

/** Mensagens de erro de autenticação em português. */
export const describeAuthError = (error: unknown): string => {
  if (error instanceof ClientResponseError) {
    const data = error.response?.data as Record<string, { message?: string }> | undefined
    const fieldError =
      data && Object.values(data).find((v) => v && typeof v === 'object' && 'message' in v)
    if (fieldError?.message) return fieldError.message
    if (error.status === 400) return 'E-mail ou senha inválidos.'
    if (error.status === 401) return 'E-mail ou senha inválidos.'
    if (error.status === 403) return 'Acesso não autorizado.'
    if (error.status === 404) return 'Recurso não encontrado.'
    if (error.status >= 500) return 'O servidor demorou a responder. Tente novamente.'
    return error.message || 'Não foi possível concluir a operação.'
  }
  const message = error instanceof Error ? error.message : ''
  if (message.includes('Failed to fetch')) return 'Sem conexão com o servidor do estúdio.'
  return message || 'Não foi possível concluir a operação.'
}
