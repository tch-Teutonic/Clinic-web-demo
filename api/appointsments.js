import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';

let db;

async function getDb() {
  if (!db) {
    db = await open({
      filename: path.join(process.cwd(), 'db', 'clinic.db'),
      driver: sqlite3.Database
    });
    await db.exec(`CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT, email TEXT, phone TEXT, date TEXT, service TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
  }
  return db;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { name, email, phone, date, service } = req.body;
  if (!name || !email || !date) return res.status(400).json({ error: 'Missing fields' });
  const db = await getDb();
  await db.run('INSERT INTO appointments (name, email, phone, date, service) VALUES (?, ?, ?, ?, ?)', [name, email, phone, date, service]);
  res.status(200).json({ message: 'Appointment requested! We will confirm within 24h.' });
}