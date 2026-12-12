// Pure margin math in integer cents. A missing (null/undefined) input never
// defaults to 0: any missing input makes the result null ("not entered").
// A real 0 is an entered value.
//
// All-in cost is the sum of 5 operator-entered components: purchase price,
// auction fee, transport cost, recon cost and holding cost. Holding cost is an
// operator-entered dollar amount in integer cents -- never derived from
// days-in-inventory or any other formula.

type Cents = number | null | undefined

export type CostInputs = {
  purchase_price_cents: Cents
  auction_fee_cents: Cents
  transport_cost_cents: Cents
  recon_cost_cents: Cents
  holding_cost_cents: Cents
}

export type MarginInputs = CostInputs & { price_cents: Cents }

function isEntered(n: Cents): n is number {
  return typeof n === 'number'
}

export function allInCostCents(v: CostInputs): number | null {
  const {
    purchase_price_cents: p,
    auction_fee_cents: a,
    transport_cost_cents: t,
    recon_cost_cents: r,
    holding_cost_cents: h,
  } = v
  if (!isEntered(p) || !isEntered(a) || !isEntered(t) || !isEntered(r) || !isEntered(h)) return null
  return p + a + t + r + h
}

export function frontGrossCents(v: MarginInputs): number | null {
  const cost = allInCostCents(v)
  if (!isEntered(v.price_cents) || cost === null) return null
  return v.price_cents - cost
}
