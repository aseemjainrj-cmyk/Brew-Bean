import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { db } from './db.js'

const app = express()
app.use(express.json())

const fail = (res, code, error) => res.status(code).json({ error })
const filled = (...v) => v.every((x) => String(x ?? '').trim())

// Checks the login token; sets req.userId.
function auth(req, res, next) {
  try {
    const token = req.headers.authorization?.split(' ')[1]
    req.userId = jwt.verify(token, process.env.JWT_SECRET).id
    next()
  } catch {
    fail(res, 401, 'Please log in again.')
  }
}

app.get('/api/menu', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM menu_items ORDER BY id')
  res.json(rows)
})

// New email = sign up. Existing email = password must match.
app.post('/api/login', async (req, res) => {
  const { name, email, password } = req.body ?? {}
  if (!filled(name, email) || String(password ?? '').length < 6) return fail(res, 400, 'Invalid details.')
  let [[user]] = await db.execute('SELECT * FROM users WHERE email = ?', [email])
  if (!user) {
    const hash = await bcrypt.hash(password, 10)
    const [r] = await db.execute('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)', [name, email, hash])
    user = { id: r.insertId, name, email }
  } else if (!(await bcrypt.compare(password, user.password_hash))) {
    return fail(res, 401, 'Wrong password for this email.')
  }
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' })
  res.json({ name: user.name, email: user.email, token })
})

app.get('/api/orders', auth, async (req, res) => {
  const [rows] = await db.execute(
    `SELECT o.id, o.total, o.created_at, m.name, oi.qty, oi.price
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     JOIN menu_items m ON m.id = oi.item_id
     WHERE o.user_id = ? ORDER BY o.id DESC`,
    [req.userId],
  )
  const orders = new Map()
  for (const r of rows) {
    if (!orders.has(r.id)) orders.set(r.id, { id: r.id, total: r.total, date: r.created_at, items: [] })
    orders.get(r.id).items.push({ name: r.name, qty: r.qty, price: r.price })
  }
  res.json([...orders.values()])
})

// Transaction: order + all its items are saved together, or nothing is.
app.post('/api/orders', auth, async (req, res) => {
  const { name, phone, address, items } = req.body ?? {}
  if (!filled(name, phone, address) || !Array.isArray(items) || !items.length) return fail(res, 400, 'Incomplete order.')
  const con = await db.getConnection()
  try {
    await con.beginTransaction()
    const lines = []
    for (const { id, qty } of items) {
      // Price comes from the database, never from the browser.
      const [[m]] = await con.execute('SELECT name, price FROM menu_items WHERE id = ?', [id])
      if (!m || !Number.isInteger(qty) || qty < 1) throw new Error('Invalid item in cart')
      lines.push({ id, qty, name: m.name, price: m.price })
    }
    const sub = lines.reduce((s, l) => s + l.price * l.qty, 0)
    const total = sub + Math.round(sub * 0.05)
    const [o] = await con.execute(
      'INSERT INTO orders (user_id,customer_name,phone,address,total) VALUES (?,?,?,?,?)',
      [req.userId, name, phone, address, total],
    )
    for (const l of lines) {
      await con.execute('INSERT INTO order_items VALUES (?,?,?,?)', [o.insertId, l.id, l.qty, l.price])
    }
    await con.commit()
    res.status(201).json({ id: o.insertId, total, date: new Date(), items: lines })
  } catch (err) {
    await con.rollback()
    throw err
  } finally {
    con.release()
  }
})

app.get('/api/wishlist', auth, async (req, res) => {
  const [rows] = await db.execute('SELECT item_id FROM wishlist WHERE user_id = ?', [req.userId])
  res.json(rows.map((r) => r.item_id))
})
app.put('/api/wishlist/:itemId', auth, async (req, res) => {
  await db.execute('INSERT IGNORE INTO wishlist VALUES (?,?)', [req.userId, req.params.itemId])
  res.json({ ok: true })
})
app.delete('/api/wishlist/:itemId', auth, async (req, res) => {
  await db.execute('DELETE FROM wishlist WHERE user_id = ? AND item_id = ?', [req.userId, req.params.itemId])
  res.json({ ok: true })
})

app.post('/api/reservations', async (req, res) => {
  const { name, email, phone, guests, date, time, request = '' } = req.body ?? {}
  if (!filled(name, email, phone, guests, date, time)) return fail(res, 400, 'Missing fields.')
  await db.execute(
    'INSERT INTO reservations (name,email,phone,guests,res_date,res_time,request) VALUES (?,?,?,?,?,?,?)',
    [name, email, phone, guests, date, time, request],
  )
  res.status(201).json({ ok: true })
})

app.post('/api/contact', async (req, res) => {
  const { name, email, phone = '', subject, message } = req.body ?? {}
  if (!filled(name, email, subject, message)) return fail(res, 400, 'Missing fields.')
  await db.execute(
    'INSERT INTO contact_messages (name,email,phone,subject,message) VALUES (?,?,?,?,?)',
    [name, email, phone, subject, message],
  )
  res.status(201).json({ ok: true })
})

app.post('/api/subscribe', async (req, res) => {
  const { email } = req.body ?? {}
  if (!filled(email)) return fail(res, 400, 'Email required.')
  await db.execute('INSERT IGNORE INTO subscribers (email) VALUES (?)', [email])
  res.status(201).json({ ok: true })
})

app.use((err, req, res, next) => {
  console.error(err)
  fail(res, 500, 'Server error. Check the server terminal.')
})

app.listen(5000, () => console.log('API on http://localhost:5000'))
