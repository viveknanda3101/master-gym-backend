require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');

const pool = require('./db');
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');

const app = express();

// Deploying behind a reverse proxy (nginx, Railway, Render, etc.) — needed so
// express-rate-limit and req.ip see the real client IP instead of the proxy's.
app.set('trust proxy', 1);

// ---------- core middleware ----------
app.use(helmet());
app.use(express.json({ limit: '100kb' }));

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    // allow no-origin requests (curl, server-to-server) and configured origins
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  },
}));

// Basic global rate limit to slow down abuse of the public endpoints
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }));

// ---------- routes ----------
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'connected' });
  } catch (err) {
    res.status(503).json({ ok: false, db: 'unreachable' });
  }
});
app.use('/api', publicRoutes);
app.use('/api/admin', adminRoutes);

// ---------- error handling ----------
app.use((req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  res.status(500).json({ error: 'Internal server error' });
});

// ---------- optional non-interactive admin bootstrap ----------
// For deploys with no shell access (Railway, Render, etc.): if ADMIN_USERNAME
// and ADMIN_PASSWORD are set, upsert that admin user on every startup. Safe
// to leave set across restarts — it just re-hashes and overwrites. Unset
// both env vars once you've logged in if you'd rather manage it via
// `npm run create-admin` instead.
async function ensureAdminFromEnv() {
  const { ADMIN_USERNAME, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_USERNAME || !ADMIN_PASSWORD) return;
  if (ADMIN_PASSWORD.length < 8) {
    console.warn('ADMIN_PASSWORD is set but too short (min 8 chars) — skipping admin bootstrap.');
    return;
  }
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  await pool.query(
    `INSERT INTO admin_users (username, password_hash) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
    [ADMIN_USERNAME, hash]
  );
  console.log(`Admin user "${ADMIN_USERNAME}" ensured from environment variables.`);
}

// ---------- startup ----------
// Retries the DB connection a few times so the container doesn't crash-loop
// while waiting for MySQL to finish starting up (common in docker-compose).
async function waitForDb(retries = 15, delayMs = 2000) {
  for (let i = 1; i <= retries; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      console.log(`Waiting for database... (${i}/${retries})`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw new Error('Could not connect to the database after multiple attempts.');
}

const PORT = process.env.PORT || 4000;

(async () => {
  try {
    await waitForDb();
    await ensureAdminFromEnv();
    app.listen(PORT, () => {
      console.log(`MASTER GYM API listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
})();

