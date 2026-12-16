// Opt-in somente após a migration 0009 e a validação das regras no banco de destino.
export const remotePresenterEnabled = import.meta.env.VITE_RV_PRESENTER_REMOTE_ENABLED === 'true'
