import type { ReactNode } from 'react'
import { DESKTOP_OWNER } from './localStudio'
/** No web session, password, token or account impersonation. Isolation is by OS user. */
export const useStudioAuth=()=>({user:{id:DESKTOP_OWNER,name:'Perfil local',email:''},isLoading:false})
export const AuthProvider=({children}:{children:ReactNode})=><>{children}</>
