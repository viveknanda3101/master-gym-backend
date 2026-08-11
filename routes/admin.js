const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const pool = require('../db');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again later.' },
});

// ---------------- Auth ----------------

router.post('/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const [rows] = await pool.query(
    'SELECT id, username, password_hash FROM admin_users WHERE username = ? LIMIT 1',
    [username]
  );
  const user = rows[0];
  if (!user) return res.status(401).json({ error: 'Invalid credentials.' });

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials.' });

  const token = jwt.sign(
    { sub: user.id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );

  res.json({ token, username: user.username });
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({ username: req.admin.username });
});

// Everything below requires a valid admin token
router.use(requireAdmin);

// ---------------- Generic CRUD factory ----------------
// Keeps the six near-identical content tables (facilities, trainers, gallery,
// reviews, faqs, blog_posts) from turning into 6x copy-pasted route blocks.

function crudRoutes({ table, columns, orderBy = 'sort_order, id' }) {
  const cols = columns.join(', ');
  const placeholders = columns.map(() => '?').join(', ');
  const setClause = columns.map((c) => `${c} = ?`).join(', ');

  const r = express.Router();

  r.get('/', async (req, res) => {
    const [rows] = await pool.query(`SELECT * FROM ${table} ORDER BY ${orderBy}`);
    res.json(rows);
  });

  r.post('/', async (req, res) => {
    const values = columns.map((c) => req.body[c] ?? null);
    const [result] = await pool.query(
      `INSERT INTO ${table} (${cols}) VALUES (${placeholders})`,
      values
    );
    res.status(201).json({ id: result.insertId });
  });

  r.put('/:id', async (req, res) => {
    const values = columns.map((c) => req.body[c] ?? null);
    await pool.query(`UPDATE ${table} SET ${setClause} WHERE id = ?`, [...values, req.params.id]);
    res.json({ ok: true });
  });

  r.delete('/:id', async (req, res) => {
    await pool.query(`DELETE FROM ${table} WHERE id = ?`, [req.params.id]);
    res.json({ ok: true });
  });

  return r;
}

router.use('/facilities', crudRoutes({
  table: 'facilities',
  columns: ['title', 'description', 'image_url', 'sort_order'],
}));

router.use('/trainers', crudRoutes({
  table: 'trainers',
  columns: ['name', 'role', 'image_url', 'sort_order'],
}));

router.use('/gallery', crudRoutes({
  table: 'gallery',
  columns: ['image_url', 'sort_order'],
}));

router.use('/reviews', crudRoutes({
  table: 'reviews',
  columns: ['name', 'review_text', 'rating', 'sort_order'],
}));

router.use('/faqs', crudRoutes({
  table: 'faqs',
  columns: ['question', 'answer', 'sort_order'],
}));

router.use('/blog', crudRoutes({
  table: 'blog_posts',
  columns: ['title', 'excerpt', 'image_url', 'post_date', 'sort_order'],
  orderBy: 'post_date DESC, id DESC',
}));

// ---------------- Plans (nested features — needs custom handling) ----------------

router.get('/plans', async (req, res) => {
  const [plans] = await pool.query('SELECT * FROM plans ORDER BY sort_order, id');
  const [features] = await pool.query('SELECT * FROM plan_features ORDER BY plan_id, sort_order, id');
  const byPlan = {};
  for (const f of features) (byPlan[f.plan_id] = byPlan[f.plan_id] || []).push(f);
  res.json(plans.map((p) => ({ ...p, features: byPlan[p.id] || [] })));
});

router.post('/plans', async (req, res) => {
  const { name, price, period, highlight = 0, sort_order = 0, features = [] } = req.body || {};
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      'INSERT INTO plans (name, price, period, highlight, sort_order) VALUES (?, ?, ?, ?, ?)',
      [name, price, period, highlight ? 1 : 0, sort_order]
    );
    const planId = result.insertId;
    for (let i = 0; i < features.length; i++) {
      await conn.query(
        'INSERT INTO plan_features (plan_id, feature, sort_order) VALUES (?, ?, ?)',
        [planId, features[i], i]
      );
    }
    await conn.commit();
    res.status(201).json({ id: planId });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: 'Failed to create plan.' });
  } finally {
    conn.release();
  }
});

router.put('/plans/:id', async (req, res) => {
  const { name, price, period, highlight = 0, sort_order = 0, features = [] } = req.body || {};
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      'UPDATE plans SET name = ?, price = ?, period = ?, highlight = ?, sort_order = ? WHERE id = ?',
      [name, price, period, highlight ? 1 : 0, sort_order, req.params.id]
    );
    await conn.query('DELETE FROM plan_features WHERE plan_id = ?', [req.params.id]);
    for (let i = 0; i < features.length; i++) {
      await conn.query(
        'INSERT INTO plan_features (plan_id, feature, sort_order) VALUES (?, ?, ?)',
        [req.params.id, features[i], i]
      );
    }
    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: 'Failed to update plan.' });
  } finally {
    conn.release();
  }
});

router.delete('/plans/:id', async (req, res) => {
  await pool.query('DELETE FROM plans WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

// ---------------- Leads (read + status update, no delete by default) ----------------

router.get('/contact-messages', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM contact_messages ORDER BY created_at DESC');
  res.json(rows);
});

router.put('/contact-messages/:id', async (req, res) => {
  const { status } = req.body || {};
  if (!['new', 'contacted', 'closed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  await pool.query('UPDATE contact_messages SET status = ? WHERE id = ?', [status, req.params.id]);
  res.json({ ok: true });
});

router.get('/membership-signups', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM membership_signups ORDER BY created_at DESC');
  res.json(rows);
});

router.put('/membership-signups/:id', async (req, res) => {
  const { status } = req.body || {};
  if (!['new', 'contacted', 'converted', 'closed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  await pool.query('UPDATE membership_signups SET status = ? WHERE id = ?', [status, req.params.id]);
  res.json({ ok: true });
});

module.exports = router;
