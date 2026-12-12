export interface ParsedFolder {
  folderName: string
  year: number
  make: string
  model: string
  trim: string | null
}

export interface ManifestPhoto {
  filename: string
  bytes: number
  position: number
}

export interface ManifestVehicle extends ParsedFolder {
  photos: ManifestPhoto[]
}

export interface VehicleRecord extends ManifestVehicle {
  vin: null
  mileage: null
  price_cents: null
  condition_notes: null
  purchase_price_cents: null
  auction_fee_cents: null
  transport_cost_cents: null
  recon_cost_cents: null
  holding_cost_cents: null
}

export function parseFolderName(folder: string): ParsedFolder
export function parseManifest(tsvText: string): ManifestVehicle[]
export function buildVehicleRecords(tsvText: string): VehicleRecord[]
