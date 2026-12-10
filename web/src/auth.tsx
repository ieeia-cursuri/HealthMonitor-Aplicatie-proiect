import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router'
import { api, token, type Utilizator } from './api'

interface Auth {
  utilizator: Utilizator | null
  login: (email: string, parola: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<Auth | null>(null)
const CHEIE_UTILIZATOR = 'hm_utilizator'

// Pastreaza utilizatorul autentificat si il face disponibil in toata aplicatia.
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [utilizator, setUtilizator] = useState<Utilizator | null>(() => {
    const salvat = localStorage.getItem(CHEIE_UTILIZATOR)
    return salvat && token.citeste() ? JSON.parse(salvat) : null
  })

  // la pornire, verificam ca token-ul salvat este inca valabil: un token expirat
  // primeste 401, iar api() trimite utilizatorul la pagina de autentificare
  useEffect(() => {
    if (token.citeste()) api('/auth/profil').catch(() => {})
  }, [])

  async function login(email: string, parola: string) {
    const r = await api<{ access_token: string; utilizator: Utilizator }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, parola }),
    })
    token.scrie(r.access_token)
    localStorage.setItem(CHEIE_UTILIZATOR, JSON.stringify(r.utilizator))
    setUtilizator(r.utilizator)
  }

  function logout() {
    token.sterge()
    localStorage.removeItem(CHEIE_UTILIZATOR)
    setUtilizator(null)
    queryClient.clear() // datele utilizatorului care iese nu raman in cache
  }

  return <AuthContext.Provider value={{ utilizator, login, logout }}>{children}</AuthContext.Provider>
}

// oxlint-disable-next-line react/only-export-components -- hook-ul sta langa contextul pe care il citeste
export function useAuth(): Auth {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth trebuie folosit in interiorul AuthProvider')
  return ctx
}

// Ruta protejata: fara utilizator autentificat, redirectioneaza la /login.
export function NecesitaAutentificare({ children }: { children: ReactNode }) {
  const { utilizator } = useAuth()
  return utilizator ? children : <Navigate to="/login" replace />
}
