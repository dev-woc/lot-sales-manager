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

// A value counts as "entered" only if it is a real, finite number.
//
// `null` and `undefined` are missing. So are `NaN` and `Infinity`: neither is
// an amount an operator typed, and letting them through would render a
// fabricated-looking figure ("$NaN", "$∞") in the UI -- precisely the failure
// this module exists to prevent. `typeof n === 'number'` is too loose here
// because it accepts both. A real `0` is finite, so it stays an entered value.
function isEntered(n: Cents): n is number {
  return typeof n === 'number' && Number.isFinite(n)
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
