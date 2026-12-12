// Pure margin math in integer cents. A missing (null/undefined) input never
// defaults to 0: any missing input makes the result null ("not entered").
// A real 0 is an entered value.
//
// Holding cost is deferred until a holding-cost column exists in the schema.

type Cents = number | null | undefined

export type CostInputs = {
  purchase_price_cents: Cents
  auction_fee_cents: Cents
  transport_cost_cents: Cents
  recon_cost_cents: Cents
}

export type MarginInputs = CostInputs & { price_cents: Cents }

function isEntered(n: Cents): n is number {
  return typeof n === 'number'
}

export function allInCostCents(v: CostInputs): number | null {
  const { purchase_price_cents: p, auction_fee_cents: a, transport_cost_cents: t, recon_cost_cents: r } = v
  if (!isEntered(p) || !isEntered(a) || !isEntered(t) || !isEntered(r)) return null
  return p + a + t + r
}

export function frontGrossCents(v: MarginInputs): number | null {
  const cost = allInCostCents(v)
  if (!isEntered(v.price_cents) || cost === null) return null
  return v.price_cents - cost
}
