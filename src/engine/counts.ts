import { assertTileId, TILE_TYPE_COUNT } from './mpsz'
import type { TileId } from './types'

export type TileCounts = number[]
export type Counts34 = readonly number[] | Uint8Array

export function countTiles(tiles: readonly TileId[]): TileCounts {
  const counts = Array<number>(TILE_TYPE_COUNT).fill(0)
  for (const tile of tiles) {
    assertTileId(tile)
    counts[tile] += 1
    if (counts[tile] > 4) throw new RangeError(`More than four copies of tile ${tile}`)
  }
  return counts
}

export function assertTileCounts(counts: Counts34, label = 'tile counts'): void {
  if (counts.length !== TILE_TYPE_COUNT) {
    throw new RangeError(`${label} must contain exactly ${TILE_TYPE_COUNT} entries`)
  }
  for (let tile = 0; tile < TILE_TYPE_COUNT; tile += 1) {
    const count = counts[tile]
    if (!Number.isInteger(count) || count < 0 || count > 4) {
      throw new RangeError(`${label}[${tile}] must be an integer from 0 to 4`)
    }
  }
}

export function totalTiles(counts: Counts34): number {
  assertTileCounts(counts)
  return Array.from(counts).reduce((sum, count) => sum + count, 0)
}
