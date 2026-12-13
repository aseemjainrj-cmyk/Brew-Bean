import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react'
import api from '../api'
import { useAuth } from './AuthContext'

// Orders live in MySQL; loaded whenever a user logs in.
const OrdersContext = createContext(null)

export function OrdersProvider({ children }) {
  const { user } = useAuth()
  const [orders, setOrders] = useState([])

  useEffect(() => {
    setOrders([])
    if (!user) return
    let stale = false
    api('/orders').then((rows) => !stale && setOrders(rows)).catch(console.error)
    return () => { stale = true }
  }, [user])

  const addOrder = useCallback(async (order) => {
    const saved = await api('/orders', { method: 'POST', body: order })
    setOrders((prev) => [saved, ...prev])
    return saved
  }, [])

  const value = useMemo(() => ({ orders, addOrder }), [orders, addOrder])
  return <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>
}

export const useOrders = () => {
  const ctx = useContext(OrdersContext)
  if (!ctx) throw new Error('useOrders must be used inside <OrdersProvider>')
  return ctx
}
