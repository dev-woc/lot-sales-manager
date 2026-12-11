import type { VehicleRecord } from './lib/manifest.mjs'

export interface SqlClient {
  query(text: string, params?: unknown[]): Promise<Array<Record<string, unknown>>>
}

export function seed(
  sqlClient: SqlClient,
  records: VehicleRecord[],
): Promise<{ vehicles: number; photos: number }>
