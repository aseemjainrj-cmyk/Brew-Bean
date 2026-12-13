// Run once: creates the database, the tables, and fills the menu.
import { readFile } from 'node:fs/promises'
import mysql from 'mysql2/promise'
import { config } from './db.js'
import { menuItems } from '../src/data/menu.js'

const con = await mysql.createConnection({ ...config, multipleStatements: true })
const name = mysql.escapeId(process.env.DB_NAME)
await con.query(`CREATE DATABASE IF NOT EXISTS ${name}; USE ${name};`)
await con.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'))
await con.query(
  'INSERT IGNORE INTO menu_items (id,name,category,price,rating,description,image) VALUES ?',
  [menuItems.map((m) => [m.id, m.name, m.category, m.price, m.rating, m.description, m.image])],
)
console.log('Database ready ✔')
await con.end()
process.exit(0)
