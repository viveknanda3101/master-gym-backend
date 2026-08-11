-- ============================================================
-- MASTER GYM — MySQL schema + seed data
-- Run this once against a fresh database:
--   mysql -u root -p master_gym < schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS master_gym CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE master_gym;

-- ---------- Content tables (power the public site) ----------

CREATE TABLE IF NOT EXISTS facilities (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS trainers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  role VARCHAR(120) NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS plans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  price VARCHAR(40) NOT NULL,      -- stored as displayed, e.g. "₹6000"
  period VARCHAR(40) NOT NULL,     -- e.g. "/ month"
  highlight TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS plan_features (
  id INT AUTO_INCREMENT PRIMARY KEY,
  plan_id INT NOT NULL,
  feature VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS gallery (
  id INT AUTO_INCREMENT PRIMARY KEY,
  image_url VARCHAR(500) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  review_text TEXT NOT NULL,
  rating TINYINT NOT NULL DEFAULT 5,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS faqs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question VARCHAR(255) NOT NULL,
  answer TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS blog_posts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  excerpt TEXT NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  post_date DATE NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------- Lead capture tables ----------

CREATE TABLE IF NOT EXISTS contact_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('new','contacted','closed') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS membership_signups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(150) NULL,
  plan_name VARCHAR(80) NOT NULL,
  status ENUM('new','contacted','converted','closed') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------- Admin auth ----------

CREATE TABLE IF NOT EXISTS admin_users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- Seed data — mirrors what was hardcoded in the frontend JS
-- ============================================================

INSERT INTO facilities (title, description, image_url, sort_order) VALUES
('Strength & Free Weights', 'Full range of Olympic plates, barbells, dumbbells up to 50kg and power racks.', 'https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYMQWE_vnena2', 1),
('Cardio Zone', 'Treadmills, cross-trainers, spin bikes and rowing machines with performance tracking.', 'https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYMQWER_q7ln2p', 2),
('Functional Training', 'Battle ropes, kettlebells, TRX and sled zones for athletic conditioning.', 'https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYMQWERTY_pu9nxx', 3),
('Personal Training Studio', '1-on-1 coaching bays for form correction and custom programming.', 'https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYM2_bx5c5u', 4),
('Locker''s', 'Clean, secure changing rooms with hot showers for men and women.', 'https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/POIU_iw80qd', 5),
('Nutrition Consultation', 'Diet planning and supplementation guidance from certified staff.', 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?q=80&w=1200&auto=format&fit=crop', 6);

INSERT INTO trainers (name, role, image_url, sort_order) VALUES
('Coach MURARI', 'Head Strength Coach', 'https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYM_LOGO_zhndkm', 1);

INSERT INTO plans (name, price, period, highlight, sort_order) VALUES
('Basic', '₹3000', '/ month', 0, 1),
('Pro', '₹6000', '/ 3+1month', 1, 2),
('Elite', '₹9000', '/ 6month', 0, 3),
('Premium', '₹12,000', '/ 12month', 0, 4);

INSERT INTO plan_features (plan_id, feature, sort_order) VALUES
(1, 'Full gym floor access', 1),
(1, 'Locker access', 2),
(1, 'Free fitness assessment', 3),
(2, 'Everything in Basic', 1),
(2, '2 personal training sessions / month', 2),
(2, 'Diet plan consultation', 3),
(2, 'Access to group classes', 4),
(3, 'Everything in Pro', 1),
(3, 'Unlimited personal training', 2),
(3, 'Custom nutrition plan', 3),
(3, 'Priority equipment booking', 4),
(4, 'Everything in Pro', 1),
(4, 'Unlimited personal training', 2),
(4, 'Custom nutrition plan', 3),
(4, 'Priority equipment booking', 4);

INSERT INTO gallery (image_url, sort_order) VALUES
('https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYM1_tgrwls', 1),
('https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYM2_bx5c5u', 2),
('https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYM3_dpy0s1', 3),
('https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYMQWE_vnena2', 4),
('https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYMQQ_hfkgki', 5),
('https://images.unsplash.com/photo-1571902943202-507ec2618e8f?q=80&w=1000&auto=format&fit=crop', 6),
('https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?q=80&w=1000&auto=format&fit=crop', 7),
('https://images.unsplash.com/photo-1517963628607-235ccdd5476c?q=80&w=1000&auto=format&fit=crop', 8);

INSERT INTO reviews (name, review_text, rating, sort_order) VALUES
('Sudheer Kumar', 'Excellent gym — the workouts are fun, fellow members are inspiring, and sessions are led by professional trainers.', 5, 1),
('Member Review', 'Clean equipment, motivating environment and trainers who genuinely track your progress.', 5, 2),
('Member Review', 'Great value for the facilities on offer, and the location is convenient for the neighborhood.', 5, 3);

INSERT INTO faqs (question, answer, sort_order) VALUES
('What are your gym timings?', 'We''re open 7 days a week with morning and evening sessions. Check the live hours on our Google Maps card on the Contact section for the most accurate timing.', 1),
('Do you offer a free trial?', 'Yes — call or WhatsApp us to book a free fitness assessment and trial session before you commit to a plan.', 2),
('Do you have personal trainers?', 'Yes, our certified coaches offer 1-on-1 personal training as part of Pro and Elite memberships, or as an add-on to Basic.', 3),
('Is parking available?', 'Yes, parking is available near the facility on Papiah Yadav Nagar.', 4),
('Do you provide diet and nutrition plans?', 'Yes, our in-house nutrition consultation helps you build a diet plan that matches your training goals.', 5);

INSERT INTO blog_posts (title, excerpt, image_url, post_date, sort_order) VALUES
('A Beginner''s Guide to Strength Training', 'New to the gym floor? Here''s how to build a simple, safe strength routine in your first month.', 'https://res.cloudinary.com/jpucuw1h/image/upload/f_auto,q_auto/GYMQWE_vnena2', '2026-05-12', 1);

-- No admin user is seeded here on purpose — passwords need a real bcrypt hash
-- generated on your machine, not a hardcoded one shipped in a script.
-- After setting up the database, run:
--   npm run create-admin
-- which will prompt for a username/password and insert it securely.
