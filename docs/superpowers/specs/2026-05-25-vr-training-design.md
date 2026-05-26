# VR Safety Training Booking — Design Spec

**Date:** 2026-05-25
**Status:** Approved → in implementation
**Approach:** Refactor existing LineBook SaaS in place — strip multi-tenant code, keep Next.js 16 / Supabase / LIFF / LINE push infrastructure.

---

## 1. Purpose

Single-tenant booking system for VR safety training. One organization, three physical locations, ~1,050 employees over May–Nov.

**Schedule baseline:**
- 15-min slot, 1 employee/slot
- 5 hours/day × 4 slot/hr = **20 slots/day**
- 2 days/week (default Wed + Fri)
- กรุงเทพ (พ.ค., 90 คน) → ฉะเชิงเทรา (พ.ค.–ส.ค., 480 คน) → สมุทรปราการ (ส.ค.–พ.ย., 480 คน)

---

## 2. Data model

```sql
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

-- 1 emp_id = 1 active booking
CREATE UNIQUE INDEX bookings_active_employee_uniq
  ON bookings(employee_id)
  WHERE status IN ('booked','checked_in','completed');

CREATE INDEX bookings_status_idx ON bookings(status);
CREATE INDEX bookings_reminder_idx ON bookings(status, reminded_at)
  WHERE status = 'booked' AND reminded_at IS NULL;

CREATE TABLE admin_users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Race condition handling:** `bookings.slot_id` UNIQUE → second concurrent insert returns SQLSTATE `23505` → API returns HTTP 409.

---

## 3. File ownership map (for parallel agents)

### Agent FOUNDATION (Wave 1 — sequential, must finish first)
**Writes:**
- `supabase/schema.sql` — full replacement
- `supabase/migrations/018_vr_training_reset.sql` — for incremental apply
- `src/lib/supabase.ts` — strip all shop functions, keep only `supabaseAdmin()`/`supabasePublic()`
- `src/lib/admin-auth.ts` — single password (env `ADMIN_PASSWORD`) + admin_users fallback
- `src/lib/line.ts` — credentials from env only (`LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`, `LIFF_ID`)
- `src/proxy.ts` — replace with admin-only auth guard (no subdomain routing)
- `src/app/layout.tsx` — simplify, drop ThemeProvider
- `tailwind.config.ts` — adopt safety/industrial palette
- `vercel.json` — cron `*/1 * * * *`

### Agent DEMOLISH (Wave 1 — sequential, parallel with FOUNDATION is OK because no file overlap)
**Deletes:**
- Whole dirs: `src/app/{super,signup,booking,my-bookings,profile,services,login}`, `src/app/api/{super,signup,shop,lookup-shop-by-email,catalog,coupons,customers,loyalty,my-bookings,rebook,reviews,waitlist}`, `src/app/admin/{ai-settings,coupons,customers,impersonate,linex-studio,reviews,services,setup,shop-info,staff,templates,theme,working-hours,analytics,auth}`, `src/lib/{ai,linex-studio,presets}`
- Files: `src/lib/{super-admin-auth.ts,impersonation-token.ts,impersonation-token.test.ts,request-context.ts,rich-menu.ts,vercel-domains.ts,shop-theme.ts,themes.ts,theme-context.tsx,booking.ts,coupons.ts,loyalty.ts,analytics.ts,handoff.ts,flex.ts,thai-nlp.ts,zai.ts,zai.test.ts,admin-session-token.ts,admin-session-token.test.ts}`
- Scripts: `scripts/{setup-richmenu.mjs,vercel-setup-domains.mjs,cloudflare-setup-dns.mjs,create-super-admin.mjs,seed-demo.mjs,screenshot-pages.mjs}`
- Migrations 001–017 stay on disk (historical record) — schema.sql now stands alone
- `src/app/api/line/` — keep for now, LIFF still uses it (Agent API rewrites)

### Agent LIFF (Wave 2 — parallel)
**Writes:**
- `src/app/liff/layout.tsx` — minimal LIFF init wrapper
- `src/app/liff/page.tsx` — landing → redirects to `/liff/book`
- `src/app/liff/book/page.tsx` — 4-step wizard
- `src/app/liff/book/_components/{LocationPicker,DatePicker,SlotPicker,DetailsForm}.tsx`
- `src/app/liff/book/confirmation/page.tsx`
- `src/app/liff/my-booking/page.tsx` — view own booking + cancel
- `src/components/Button.tsx`, `Input.tsx` (if missing) — minimal
- **Reads:** `GET /api/locations`, `GET /api/slots?location_id&date`, `GET /api/bookings/me?emp_id`
- **Writes via:** `POST /api/bookings`, `DELETE /api/bookings/:id`

### Agent ADMIN (Wave 2 — parallel)
**Writes:**
- `src/app/admin/page.tsx` — tab container
- `src/app/admin/_components/{TodayTab,SlotsTab,GenerateTab,ExportTab}.tsx`
- `src/app/admin/_components/LocationSelector.tsx`
- `src/app/admin/login/page.tsx` — simple password form
- `src/app/admin/_ctx.ts` — kept, simplified (no shop)
- Uses Supabase Realtime subscription on `bookings` table

### Agent API (Wave 2 — parallel)
**Writes:**
- `src/app/api/locations/route.ts` — `GET` list
- `src/app/api/slots/route.ts` — `GET ?location_id&date_from&date_to`
- `src/app/api/bookings/route.ts` — `POST` (create), `GET ?employee_id` (lookup)
- `src/app/api/bookings/[id]/route.ts` — `DELETE` (cancel, >24h before)
- `src/app/api/admin/locations/route.ts` — `POST` create, `PATCH` toggle
- `src/app/api/admin/slots/route.ts` — `POST` bulk generate, `DELETE` range
- `src/app/api/admin/slots/[id]/block/route.ts` — toggle blocked
- `src/app/api/admin/bookings/[id]/checkin/route.ts` — mark checked_in
- `src/app/api/admin/bookings/[id]/no-show/route.ts` — mark no_show
- `src/app/api/admin/export/route.ts` — stream .xlsx via `exceljs`
- `src/app/api/cron/reminders/route.ts` — 15-min reminder push
- `src/app/api/admin/login/route.ts` — issue session cookie
- Adds `exceljs` to package.json deps

### Agent TESTS (Wave 3 — after all above)
- `npm install` (incl. exceljs)
- `npm run tsc`, fix errors
- `npm run lint`, fix errors
- `npm run build`
- Smoke tests for booking POST + cron route

---

## 4. API contracts

### `POST /api/bookings`
```ts
// body
{ slot_id: number, employee_id: string, first_name: string,
  last_name: string, phone: string, line_user_id?: string }
// 201 → { id, slot: { start_at, end_at, location_name } }
// 409 (slot taken)    → { error: 'slot_taken' }
// 409 (emp duplicate) → { error: 'employee_already_booked',
//                         existing: { date, time, location } }
// 400 → { error: 'invalid_input', details: {...} }
```

### `POST /api/admin/slots` (bulk)
```ts
{ location_id: number,
  date_from: '2026-05-01', date_to: '2026-05-31',
  weekdays: [3, 5],     // 0=Sun..6=Sat (3=Wed, 5=Fri)
  start_time: '09:00', end_time: '14:00',
  slot_minutes: 15 }
// 200 → { created: number, skipped_existing: number }
```

### `GET /api/admin/export?location_id=&date_from=&date_to=`
Returns `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
Columns: รหัสพนักงาน, ชื่อจริง, นามสกุล, เบอร์โทร, วันที่, เวลา, สถานที่, สถานะ, เวลา check-in

### `GET /api/cron/reminders`
- Header: `Authorization: Bearer ${CRON_SECRET}` (required if env set)
- Picks bookings where `status='booked'` AND `reminded_at IS NULL` AND `start_at ∈ [now+14m, now+16m]`
- For each, push LINE flex message, set `reminded_at = now()`
- Returns `{ pushed: number, errors: number }`

---

## 5. Env vars

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
LINE_CHANNEL_ACCESS_TOKEN
LINE_CHANNEL_SECRET
NEXT_PUBLIC_LIFF_ID
ADMIN_PASSWORD                # fallback if no admin_users row
ADMIN_SESSION_SECRET          # HMAC key for cookie
CRON_SECRET                   # optional, required if set
```

Dropped: `ROOT_DOMAIN`, `DEFAULT_SHOP_ID`, `VERCEL_TOKEN/PROJECT_ID/TEAM_ID`, `SUPER_ADMIN_SESSION_SECRET`, `ADDITIONAL_ROOT_DOMAINS`.

---

## 6. UI / theme

Tailwind palette swap:
- `safety`: orange (primary, like high-vis vest)
- `steel`: cool greys
- `caution`: yellow accent
- Drop `forest`/`paper`/`ink`/`ochre`/`clay`/`sage`/`brand`

Fonts: keep IBM Plex Sans Thai Looped (Thai is mandatory).
