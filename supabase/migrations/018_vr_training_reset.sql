-- Migration 018 — Reset LineBook SaaS schema and install VR Safety Training schema.
-- DESTRUCTIVE: drops every multi-tenant table. Run only when migrating an existing
-- LineBook install to the VR training app.

DROP TABLE IF EXISTS
  bookings, slots,
  customers, services, staff, working_hours, time_off,
  message_templates, reviews, push_history,
  ai_chat_history, ai_settings, ai_handoff, ai_settings_keys, ai_vision_settings,
  coupons, coupon_uses,
  points_ledger, loyalty_tiers, referrals, birthday_log,
  super_admins, admin_users,
  shops, linex_studio_projects, linex_studio_assets,
  google_oauth_states
CASCADE;

CREATE TABLE locations (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE slots (
  id BIGSERIAL PRIMARY KEY,
  location_id INT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  start_at TIMESTAMPTZ NOT NULL,
  end_at   TIMESTAMPTZ NOT NULL,
  capacity INT NOT NULL DEFAULT 1 CHECK (capacity >= 1),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','blocked','full')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (location_id, start_at)
);
CREATE INDEX slots_start_at_idx ON slots(start_at);
CREATE INDEX slots_location_start_idx ON slots(location_id, start_at);

CREATE TABLE bookings (
  id BIGSERIAL PRIMARY KEY,
  slot_id BIGINT NOT NULL UNIQUE REFERENCES slots(id) ON DELETE CASCADE,
  employee_id TEXT NOT NULL CHECK (employee_id ~ '^[0-9]{6}$'),
  first_name TEXT NOT NULL,
  last_name  TEXT NOT NULL,
  phone TEXT NOT NULL,
  line_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'booked'
    CHECK (status IN ('booked','checked_in','completed','no_show','cancelled')),
  checked_in_at TIMESTAMPTZ,
  reminded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX bookings_active_employee_uniq
  ON bookings(employee_id)
  WHERE status IN ('booked','checked_in','completed');

CREATE INDEX bookings_status_idx ON bookings(status);
CREATE INDEX bookings_reminder_idx ON bookings(status, reminded_at)
  WHERE status = 'booked' AND reminded_at IS NULL;
CREATE INDEX bookings_slot_idx ON bookings(slot_id);

CREATE TABLE admin_users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO locations (name) VALUES
  ('กรุงเทพ'),
  ('โรงงานฉะเชิงเทรา'),
  ('โรงงานสมุทรปราการ');
