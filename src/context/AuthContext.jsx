import { createContext, useContext, useMemo, useCallback } from 'react'
import api from '../api'
import useLocalStorage from '../hooks/useLocalStorage'

// Auth is checked against MySQL; only the session (name, email, token) stays in the browser.
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useLocalStorage('brewbean_session', null)

  const login = useCallback(
    async (name, email, password) => setUser(await api('/login', { method: 'POST', body: { name, email, password } })),
    [setUser],
  )
  const logout = useCallback(() => setUser(null), [setUser])

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
