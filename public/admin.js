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
  }
  return db;
}

export default async function handler(req, res) {
  const { key } = req.query;
  if (key !== process.env.ADMIN_SECRET_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const db = await getDb();
  const appointments = await db.all('SELECT * FROM appointments ORDER BY created_at DESC');
  const total = await db.get('SELECT COUNT(*) as count FROM appointments');
  const today = await db.get(`SELECT COUNT(*) as count FROM appointments WHERE date = date('now')`);
  res.status(200).json({
    appointments,
    stats: { total: total.count, today: today.count || 0 }
  });
}