-- ============================================================
-- Brine Trackers — Brine Tank Backwash & Brine Regeneration
--
-- Operational maintenance schedules for water refilling
-- stations that use a softener / brine system:
--   • Brine Tank Backwash   — every 3 days (default)
--   • Brine Regeneration    — every 2 days (default)
--
-- Follows the exact same pattern as bacteriological_test_logs
-- and physical_chemical_test_logs: one row per event, interval
-- configured in station_settings, zone computed in-app.
-- ============================================================

-- ── Brine Tank Backwash Logs ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS brine_tank_backwash_logs (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id  uuid        NOT NULL,
  tested_at   timestamptz NOT NULL DEFAULT now(),
  notes       text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE brine_tank_backwash_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "station_isolation"
  ON brine_tank_backwash_logs
  FOR ALL TO authenticated
  USING      (station_id = (auth.jwt() -> 'app_metadata' ->> 'station_id')::uuid)
  WITH CHECK (station_id = (auth.jwt() -> 'app_metadata' ->> 'station_id')::uuid);

CREATE INDEX IF NOT EXISTS brine_tank_backwash_logs_station_tested_at
  ON brine_tank_backwash_logs (station_id, tested_at DESC);

-- ── Brine Regeneration Logs ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS brine_regeneration_logs (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id  uuid        NOT NULL,
  tested_at   timestamptz NOT NULL DEFAULT now(),
  notes       text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE brine_regeneration_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "station_isolation"
  ON brine_regeneration_logs
  FOR ALL TO authenticated
  USING      (station_id = (auth.jwt() -> 'app_metadata' ->> 'station_id')::uuid)
  WITH CHECK (station_id = (auth.jwt() -> 'app_metadata' ->> 'station_id')::uuid);

CREATE INDEX IF NOT EXISTS brine_regeneration_logs_station_tested_at
  ON brine_regeneration_logs (station_id, tested_at DESC);

-- ── station_settings columns ─────────────────────────────────────────────────
-- NULL = not configured (same convention as the other interval-based trackers).
-- schedule_type DEFAULT 'day_count' so every existing station continues
-- exactly as before — owner must opt in to change cadence.

ALTER TABLE station_settings

  -- ── Brine Tank Backwash ───────────────────────────────────────────────────
  ADD COLUMN IF NOT EXISTS brine_tank_backwash_interval_days integer
    CHECK (brine_tank_backwash_interval_days >= 1),

  ADD COLUMN IF NOT EXISTS brine_tank_backwash_alert_enabled boolean,

  ADD COLUMN IF NOT EXISTS brine_tank_backwash_schedule_type text
    NOT NULL DEFAULT 'day_count'
    CHECK (brine_tank_backwash_schedule_type IN ('day_count', 'date', 'weekday')),

  ADD COLUMN IF NOT EXISTS brine_tank_backwash_due_day integer
    CHECK (brine_tank_backwash_due_day BETWEEN 1 AND 31),

  ADD COLUMN IF NOT EXISTS brine_tank_backwash_due_week_number integer
    CHECK (brine_tank_backwash_due_week_number BETWEEN 1 AND 5),

  ADD COLUMN IF NOT EXISTS brine_tank_backwash_due_weekday integer
    CHECK (brine_tank_backwash_due_weekday BETWEEN 0 AND 6),

  ADD COLUMN IF NOT EXISTS brine_tank_backwash_frequency_cadence text
    CHECK (brine_tank_backwash_frequency_cadence IN ('monthly', 'quarterly', 'custom')),

  ADD COLUMN IF NOT EXISTS brine_tank_backwash_frequency_interval_months integer
    CHECK (brine_tank_backwash_frequency_interval_months >= 1),

  -- ── Brine Regeneration ────────────────────────────────────────────────────
  ADD COLUMN IF NOT EXISTS brine_regeneration_interval_days integer
    CHECK (brine_regeneration_interval_days >= 1),

  ADD COLUMN IF NOT EXISTS brine_regeneration_alert_enabled boolean,

  ADD COLUMN IF NOT EXISTS brine_regeneration_schedule_type text
    NOT NULL DEFAULT 'day_count'
    CHECK (brine_regeneration_schedule_type IN ('day_count', 'date', 'weekday')),

  ADD COLUMN IF NOT EXISTS brine_regeneration_due_day integer
    CHECK (brine_regeneration_due_day BETWEEN 1 AND 31),

  ADD COLUMN IF NOT EXISTS brine_regeneration_due_week_number integer
    CHECK (brine_regeneration_due_week_number BETWEEN 1 AND 5),

  ADD COLUMN IF NOT EXISTS brine_regeneration_due_weekday integer
    CHECK (brine_regeneration_due_weekday BETWEEN 0 AND 6),

  ADD COLUMN IF NOT EXISTS brine_regeneration_frequency_cadence text
    CHECK (brine_regeneration_frequency_cadence IN ('monthly', 'quarterly', 'custom')),

  ADD COLUMN IF NOT EXISTS brine_regeneration_frequency_interval_months integer
    CHECK (brine_regeneration_frequency_interval_months >= 1);

-- ── get_brine_tank_backwash_history RPC ──────────────────────────────────────
-- Mirrors get_bacteriological_test_history exactly. Returns all events for a
-- station most-recent-first, with days elapsed since the previous event.

CREATE OR REPLACE FUNCTION public.get_brine_tank_backwash_history(p_station_id uuid)
RETURNS TABLE (
  id              uuid,
  tested_at       timestamptz,
  notes           text,
  days_since_prev integer
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    id,
    tested_at,
    notes,
    ROUND(
      EXTRACT(EPOCH FROM
        (tested_at - LAG(tested_at) OVER (ORDER BY tested_at ASC))
      ) / 86400.0
    )::integer AS days_since_prev
  FROM   brine_tank_backwash_logs
  WHERE  station_id = p_station_id
  ORDER  BY tested_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_brine_tank_backwash_history(uuid) TO authenticated;

-- ── get_brine_regeneration_history RPC ───────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_brine_regeneration_history(p_station_id uuid)
RETURNS TABLE (
  id              uuid,
  tested_at       timestamptz,
  notes           text,
  days_since_prev integer
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    id,
    tested_at,
    notes,
    ROUND(
      EXTRACT(EPOCH FROM
        (tested_at - LAG(tested_at) OVER (ORDER BY tested_at ASC))
      ) / 86400.0
    )::integer AS days_since_prev
  FROM   brine_regeneration_logs
  WHERE  station_id = p_station_id
  ORDER  BY tested_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_brine_regeneration_history(uuid) TO authenticated;
