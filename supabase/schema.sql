-- VR Safety Training Booking — fresh single-tenant schema.
-- Apply this on a clean database, OR run supabase/migrations/018_vr_training_reset.sql
-- on top of an existing LineBook install.

CREATE TABLE IF NOT EXISTS locations (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS slots (
  id BIGSERIAL PRIMARY KEY,
  location_id INT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  start_at TIMESTAMPTZ NOT NULL,
  end_at   TIMESTAMPTZ NOT NULL,
  capacity INT NOT NULL DEFAULT 1 CHECK (capacity >= 1),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','blocked','full')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (location_id, start_at)
);
CREATE INDEX IF NOT EXISTS slots_start_at_idx ON slots(start_at);
CREATE INDEX IF NOT EXISTS slots_location_start_idx ON slots(location_id, start_at);

CREATE TABLE IF NOT EXISTS bookings (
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

CREATE UNIQUE INDEX IF NOT EXISTS bookings_active_employee_uniq
  ON bookings(employee_id)
  WHERE status IN ('booked','checked_in','completed');

CREATE INDEX IF NOT EXISTS bookings_status_idx ON bookings(status);
CREATE INDEX IF NOT EXISTS bookings_reminder_idx ON bookings(status, reminded_at)
  WHERE status = 'booked' AND reminded_at IS NULL;
CREATE INDEX IF NOT EXISTS bookings_slot_idx ON bookings(slot_id);

CREATE TABLE IF NOT EXISTS admin_users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO locations (name) VALUES
  ('กรุงเทพ'),
  ('โรงงานฉะเชิงเทรา'),
  ('โรงงานสมุทรปราการ')
ON CONFLICT DO NOTHING;
