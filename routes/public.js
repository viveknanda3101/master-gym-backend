const express = require('express');
const pool = require('../db');
const router = express.Router();

// ---------- helpers ----------
function isNonEmptyString(v, max = 500) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+\-\s()]{7,20}$/;

// ---------- content: facilities ----------
router.get('/facilities', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id, title, description, image_url AS img FROM facilities ORDER BY sort_order, id'
  );
  res.json(rows);
});

// ---------- content: trainers ----------
router.get('/trainers', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id, name, role, image_url AS img FROM trainers ORDER BY sort_order, id'
  );
  res.json(rows);
});

// ---------- content: plans (with features) ----------
router.get('/plans', async (req, res) => {
  const [plans] = await pool.query(
    'SELECT id, name, price, period, highlight FROM plans ORDER BY sort_order, id'
  );
  const [features] = await pool.query(
    'SELECT plan_id, feature FROM plan_features ORDER BY plan_id, sort_order, id'
  );
  const byPlan = {};
  for (const f of features) {
    (byPlan[f.plan_id] = byPlan[f.plan_id] || []).push(f.feature);
  }
  const result = plans.map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    period: p.period,
    highlight: !!p.highlight,
    features: byPlan[p.id] || [],
  }));
  res.json(result);
});

// ---------- content: gallery ----------
router.get('/gallery', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id, image_url AS src FROM gallery ORDER BY sort_order, id'
  );
  res.json(rows.map((r) => r.src));
});

// ---------- content: reviews ----------
router.get('/reviews', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id, name, review_text AS text, rating FROM reviews ORDER BY sort_order, id'
  );
  res.json(rows);
});

// ---------- content: faqs ----------
router.get('/faqs', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id, question AS q, answer AS a FROM faqs ORDER BY sort_order, id'
  );
  res.json(rows);
});

// ---------- content: blog ----------
router.get('/blog', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT id, title, excerpt, image_url AS img,
            DATE_FORMAT(post_date, '%d %b %Y') AS date
     FROM blog_posts ORDER BY post_date DESC, id DESC`
  );
  res.json(rows);
});

// ---------- lead capture: contact form ----------
router.post('/contact', async (req, res) => {
  const { fullName, phone, email, message } = req.body || {};

  if (!isNonEmptyString(fullName, 150)) return res.status(400).json({ error: 'Full name is required.' });
  if (!PHONE_RE.test(phone || '')) return res.status(400).json({ error: 'A valid phone number is required.' });
  if (!EMAIL_RE.test(email || '')) return res.status(400).json({ error: 'A valid email is required.' });
  if (!isNonEmptyString(message, 5000)) return res.status(400).json({ error: 'Message is required.' });

  await pool.query(
    'INSERT INTO contact_messages (full_name, phone, email, message) VALUES (?, ?, ?, ?)',
    [fullName.trim(), phone.trim(), email.trim(), message.trim()]
  );

  res.status(201).json({ ok: true });
});

// ---------- lead capture: membership signup ----------
router.post('/membership-signup', async (req, res) => {
  const { fullName, phone, email, planName } = req.body || {};

  const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
  const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPlan = typeof planName === 'string' ? planName.trim() : '';

  if (!/^[A-Za-z][A-Za-z .'-]{2,148}$/.test(cleanName)) {
    return res.status(400).json({ error: 'Please enter a valid full name.' });
  }

  if (!/^[6-9][0-9]{9}$/.test(cleanPhone)) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
  }

  if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const allowedPlans = new Set(['Basic', 'Pro', 'Elite', 'Premium']);

  if (!allowedPlans.has(cleanPlan)) {
    return res.status(400).json({ error: 'Please select a valid membership plan.' });
  }

  await pool.query(
    'INSERT INTO membership_signups (full_name, phone, email, plan_name) VALUES (?, ?, ?, ?)',
    [cleanName, cleanPhone, cleanEmail, cleanPlan]
  );

  res.status(201).json({ ok: true });
});

module.exports = router;
