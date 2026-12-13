// One small helper for every call to the backend.
export default async function api(path, { method = 'GET', body } = {}) {
  const user = JSON.parse(localStorage.getItem('brewbean_session') || 'null')
  const res = await fetch('/api' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(user && { Authorization: `Bearer ${user.token}` }),
    },
    body: body && JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status === 401 && user && path !== '/login') {
    localStorage.removeItem('brewbean_session') // expired token
    location.reload()
  }
  if (!res.ok) throw new Error(data.error || 'Cannot reach the server.')
  return data
}
