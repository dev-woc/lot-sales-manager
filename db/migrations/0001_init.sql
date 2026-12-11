-- 0001_init.sql
--
-- PROVISIONAL SCHEMA. This migration is committed as a plain file and is
-- deliberately NOT wired into `build`, `test`, or CI. The pipeline never runs
-- it, and no shared or production database is ever touched by it.
--
-- WAY-127 owns the final vehicle data model. Columns below that have no
-- collected source data yet are NULLABLE ON PURPOSE: NULL means "not entered".
-- A missing value must never be stored, defaulted, or rendered as 0.
--
-- Photo source of truth for existing seed data is `data-2026-12-08/manifest.tsv`
-- (9 vehicles, 68 photos). Nothing in this file reads it.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version     text PRIMARY KEY,
  applied_at  timestamptz NOT NULL DEFAULT now()
);

-- Provisional vehicle record. Identity fields only; no cost/margin math here.
CREATE TABLE IF NOT EXISTS vehicles (
  id          bigserial PRIMARY KEY,
  slug        text NOT NULL UNIQUE,
  year        integer,
  make        text,
  model       text,
  trim        text,

  -- Fields with no source data yet. Nullable by design: NULL == "not entered".
  -- Never backfill these with 0 or any invented/default number.
  vin         text,
  mileage     integer,
  price_cents bigint,
  cost_cents  bigint,

  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vehicle_photos (
  id          bigserial PRIMARY KEY,
  vehicle_id  bigint NOT NULL REFERENCES vehicles (id) ON DELETE CASCADE,
  filename    text NOT NULL,
  bytes       bigint,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS vehicle_photos_vehicle_id_idx
  ON vehicle_photos (vehicle_id);
