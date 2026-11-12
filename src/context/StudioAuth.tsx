import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { ClientResponseError } from 'pocketbase'
import pb from '@/lib/pocketbase/client'

export interface StudioUser {
  id: string
  email: string
  name?: string
  avatar?: string
}

interface AuthContextValue {
  user: StudioUser | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, name: string) => Promise<void>
  logout: () => void
  requestPasswordReset: (email: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const isAuthError = (error: unknown) => {
  if (error instanceof ClientResponseError) {
    if (error.status === 401 || error.status === 403) return true
  }
  const message = error instanceof Error ? error.message : String(error ?? '')
  return message.includes('auth/token')
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<StudioUser | null>(
    (pb.authStore.record as unknown as StudioUser) || null,
  )
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = pb.authStore.onChange((token, record) => {
      setUser(token && record ? (record as unknown as StudioUser) : null)
    })

    const bootstrap = async () => {
      if (!pb.authStore.isValid) {
        pb.authStore.clear()
        setIsLoading(false)
        return
      }
      try {
        const auth = await pb.collection('users').authRefresh()
        setUser(auth.record as unknown as StudioUser)
      } catch (error) {
        if (isAuthError(error)) {
          pb.authStore.clear()
          setUser(null)
        }
      } finally {
        setIsLoading(false)
      }
    }
    bootstrap()
    return () => unsubscribe()
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    setIsLoading(true)
    try {
      const auth = await pb.collection('users').authWithPassword(email.trim(), password)
      setUser(auth.record as unknown as StudioUser)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const register = useCallback(async (email: string, password: string, name: string) => {
    setIsLoading(true)
    try {
      await pb.collection('users').create({
        email: email.trim(),
        password,
        passwordConfirm: password,
        name,
      })
      const auth = await pb.collection('users').authWithPassword(email.trim(), password)
      setUser(auth.record as unknown as StudioUser)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    pb.authStore.clear()
    setUser(null)
  }, [])

  const requestPasswordReset = useCallback(async (email: string) => {
    await pb.collection('users').requestPasswordReset(email.trim())
  }, [])

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, register, logout, requestPasswordReset }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useStudioAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useStudioAuth deve ser usado dentro de AuthProvider')
  return context
}
