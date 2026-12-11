-- NULL == "not entered". No cost, VIN, price or mileage value may be defaulted
-- or backfilled by this migration or by any seed: missing data stays NULL.
--
-- 0002: vehicle data model. Idempotent; safe to re-run. 0001 is untouched.

ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS folder_name text;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS condition_notes text;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS purchase_price_cents bigint;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS auction_fee_cents bigint;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS transport_cost_cents bigint;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS recon_cost_cents bigint;

-- Intake date is never fabricated; aging is a later milestone.
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS intake_date date;

-- Status is workflow state, not a collected number, so a default is acceptable.
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'intake'
  CHECK (status IN ('intake', 'listed', 'sold', 'wholesale'));

-- price_cents (from 0001) is the asking price; cost_cents is kept as-is.
CREATE UNIQUE INDEX IF NOT EXISTS vehicles_folder_name_key ON vehicles (folder_name);

ALTER TABLE vehicle_photos ADD COLUMN IF NOT EXISTS position integer;

-- Makes the seed idempotent (ON CONFLICT target).
CREATE UNIQUE INDEX IF NOT EXISTS vehicle_photos_vehicle_id_filename_key
  ON vehicle_photos (vehicle_id, filename);
CREATE INDEX IF NOT EXISTS vehicle_photos_vehicle_id_position_idx
  ON vehicle_photos (vehicle_id, position);
