/**
 * Pure manifest parsing helpers. No I/O, no side effects at import time.
 */

const KNOWN_MAKES = ['mercedes-benz', 'hyundai', 'toyota', 'cadillac', 'honda', 'lincoln', 'dodge']

// NOTE: "Passport" is a travel-trailer brand, so 2018-passport-travel-trailer
// is parsed as make=Passport, model=Travel Trailer. That is a judgment call;
// Jordan should confirm it.
const KNOWN_MODELS = [
  'santa-fe',
  'highlander',
  'srx',
  'pilot',
  'travel-trailer',
  'clk350',
  'mkc',
  'e350',
  'grand-caravan',
]

const UPPER = new Set(['ex-l', 'sxt', 'srx', 'clk350', 'e350', 'mkc'])

function display(slug) {
  if (slug === 'mercedes-benz') return 'Mercedes-Benz'
  if (UPPER.has(slug)) return slug.toUpperCase()
  return slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export function parseFolderName(folder) {
  const m = /^(\d{4})-(.+)$/.exec(folder)
  if (!m) throw new Error(`Bad folder name: ${JSON.stringify(folder)}`)
  const year = Number(m[1])
  let rest = m[2]

  let make = KNOWN_MAKES.find((k) => rest === k || rest.startsWith(`${k}-`))
  if (make) {
    rest = rest.slice(make.length).replace(/^-/, '')
  } else {
    const i = rest.indexOf('-')
    make = i === -1 ? rest : rest.slice(0, i)
    rest = i === -1 ? '' : rest.slice(i + 1)
  }

  let model = KNOWN_MODELS.find((k) => rest === k || rest.startsWith(`${k}-`))
  if (model) {
    rest = rest.slice(model.length).replace(/^-/, '')
  } else {
    const i = rest.indexOf('-')
    model = i === -1 ? rest : rest.slice(0, i)
    rest = i === -1 ? '' : rest.slice(i + 1)
  }

  return {
    folderName: folder,
    year,
    make: display(make),
    model: display(model),
    trim: rest ? display(rest) : null,
  }
}

export function parseManifest(tsvText) {
  const lines = tsvText.split('\n').map((l) => l.replace(/\r$/, ''))
  while (lines.length && lines[lines.length - 1] === '') lines.pop()

  const byFolder = new Map()
  lines.forEach((line, idx) => {
    const where = `line ${idx + 1}`
    const fields = line.split('\t')
    // The real manifest has no header and no seq column: folder, filename, bytes.
    if (fields.length !== 3) {
      throw new Error(`${where}: expected 3 tab-separated fields, got ${fields.length}`)
    }
    const [folder, filename, bytesText] = fields
    if (!/^\d+$/.test(bytesText)) throw new Error(`${where}: bad byte count ${JSON.stringify(bytesText)}`)
    if (!/^[A-Za-z0-9_-]+\.jpg$/.test(filename)) throw new Error(`${where}: bad filename ${JSON.stringify(filename)}`)
    if (!folder) throw new Error(`${where}: empty folder`)

    let vehicle = byFolder.get(folder)
    if (!vehicle) {
      vehicle = { ...parseFolderName(folder), photos: [] }
      byFolder.set(folder, vehicle)
    }
    vehicle.photos.push({ filename, bytes: Number(bytesText), position: vehicle.photos.length + 1 })
  })
  return [...byFolder.values()]
}

export function buildVehicleRecords(tsvText) {
  return parseManifest(tsvText).map((v) => ({
    ...v,
    vin: null,
    mileage: null,
    price_cents: null,
    condition_notes: null,
    purchase_price_cents: null,
    auction_fee_cents: null,
    transport_cost_cents: null,
    recon_cost_cents: null,
    holding_cost_cents: null,
  }))
}
