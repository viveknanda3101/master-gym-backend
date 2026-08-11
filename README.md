# MASTER GYM — Backend (Node.js + Express + MySQL)

REST API that powers the MASTER GYM website: serves all the site content
(facilities, trainers, plans, gallery, reviews, FAQs, blog) from MySQL instead
of hardcoded arrays, stores contact-form and membership-signup leads in the
database, and gives you a JWT-protected admin API to manage everything.

## 1. Requirements

- Node.js 18+
- MySQL 8+ (or MariaDB 10.5+)

## 2. Install

```bash
cd master-gym-backend
npm install
```

## 3. Create the database

```bash
mysql -u root -p < schema.sql
```

This creates the `mastergym` database, all tables, and seeds it with the
content that used to be hardcoded in the site's JavaScript (facilities,
trainers, plans, gallery, reviews, FAQs, the one blog post). It does **not**
create an admin login — that's step 5.

## 4. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:
- `DB_USER` / `DB_PASSWORD` — your MySQL credentials
- `CORS_ORIGIN` — the origin(s) your frontend is served from (e.g.
  `http://localhost:5500` while testing, your real domain in production)
- `JWT_SECRET` — generate one with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```

## 5. Create your admin login

```bash
npm run create-admin
```

You'll be prompted for a username and password (8+ characters). This hashes
the password with bcrypt and stores it — nothing sensitive is ever hardcoded
in the repo. Run this again any time to reset the password.

## 6. Run the server

```bash
npm start        # production
npm run dev       # auto-restarts on file changes
```

The API comes up on `http://localhost:4000` (or whatever `PORT` you set).

## API overview

### Public (no auth) — `GET`
```
/api/facilities
/api/trainers
/api/plans
/api/gallery
/api/reviews
/api/faqs
/api/blog
```

### Public (no auth) — `POST` (lead capture)
```
POST /api/contact
  { fullName, phone, email, message }

POST /api/membership-signup
  { fullName, phone, email?, planName }
```

### Admin (requires `Authorization: Bearer <token>`)
```
POST /api/admin/login          { username, password } -> { token }
GET  /api/admin/me

GET/POST            /api/admin/facilities
PUT/DELETE          /api/admin/facilities/:id
                     (same pattern for /trainers, /gallery, /reviews, /faqs, /blog)

GET/POST            /api/admin/plans          (POST/PUT body includes features: string[])
PUT/DELETE          /api/admin/plans/:id

GET                 /api/admin/contact-messages
PUT                 /api/admin/contact-messages/:id   { status: 'new'|'contacted'|'closed' }

GET                 /api/admin/membership-signups
PUT                 /api/admin/membership-signups/:id { status: 'new'|'contacted'|'converted'|'closed' }
```

Get a token:
```bash
curl -X POST http://localhost:4000/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"username":"YOUR_USERNAME","password":"YOUR_PASSWORD"}'
```

Use it:
```bash
curl http://localhost:4000/api/admin/contact-messages \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Frontend

`master-gym-webapp.html` has been updated to fetch its content from this API
instead of using hardcoded JS arrays, and the contact form now POSTs to
`/api/contact`. Set the `API_BASE` constant near the top of its `<script>`
block to wherever this backend is deployed.

`admin.html` is a small login + dashboard page for managing content and
viewing leads — point it at the same `API_BASE`.

## Deployment notes

- Never commit `.env`.
- Put this behind HTTPS in production (CORS + bearer tokens over plain HTTP
  is not safe).
- Consider putting the admin panel behind an extra layer (VPN, IP allowlist)
  since it's the only thing standing between the public and write access to
  your content.
- The rate limiter in `server.js` is intentionally basic — bump it up behind
  a real reverse proxy / WAF if you expect meaningful traffic.
