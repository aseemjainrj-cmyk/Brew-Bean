import { createContext, useContext, useMemo, useCallback, useState, useEffect } from 'react'
import api from '../api'
import { useAuth } from './AuthContext'
import useLocalStorage from '../hooks/useLocalStorage'

// Guests: wishlist in localStorage. Logged-in users: wishlist in MySQL.
const WishlistContext = createContext(null)

export function WishlistProvider({ children }) {
  const { user } = useAuth()
  const [guestIds, setGuestIds] = useLocalStorage('brewbean_wishlist', [])
  const [savedIds, setSavedIds] = useState([])
  const ids = user ? savedIds : guestIds

  // On login: move guest items into the database, then load the full list.
  useEffect(() => {
    setSavedIds([])
    if (!user) return
    let stale = false
    Promise.all(guestIds.map((id) => api(`/wishlist/${id}`, { method: 'PUT' })))
      .then(() => { setGuestIds([]); return api('/wishlist') })
      .then((rows) => !stale && setSavedIds(rows))
      .catch(console.error)
    return () => { stale = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const toggle = useCallback(
    (id) => {
      const flip = (prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
      if (!user) return setGuestIds(flip)
      const method = savedIds.includes(id) ? 'DELETE' : 'PUT'
      setSavedIds(flip)
      api(`/wishlist/${id}`, { method }).catch(() => setSavedIds(flip)) // undo on failure
    },
    [user, savedIds, setGuestIds],
  )
  const has = useCallback((id) => ids.includes(id), [ids])

  const value = useMemo(() => ({ ids, toggle, has }), [ids, toggle, has])
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export const useWishlist = () => {
  const ctx = useContext(WishlistContext)
  if (!ctx) throw new Error('useWishlist must be used inside <WishlistProvider>')
  return ctx
}
