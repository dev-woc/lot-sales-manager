-- NULL == "not entered". Holding cost is an operator-entered amount; it is never defaulted, backfilled or computed by this migration.
--
-- 0003: holding cost. Idempotent; safe to re-run. 0001 and 0002 are untouched.

ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS holding_cost_cents bigint;
