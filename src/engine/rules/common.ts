import type { RulesetConfig } from '../types'
import { TILE_TYPE_COUNT } from '../mpsz'

export function makeTileCopies(includeHonors: boolean, extraCopies: readonly [number, number] | null = null): number[] {
  const copies = Array<number>(TILE_TYPE_COUNT).fill(0)
  for (let tile = 0; tile < (includeHonors ? TILE_TYPE_COUNT : 27); tile += 1) copies[tile] = 4
  if (extraCopies) copies[extraCopies[0]] = extraCopies[1]
  return copies
}

export function makeRuleset(config: Omit<RulesetConfig, 'allowedTileIds' | 'targetTileLimits'>): RulesetConfig {
  const tileCopies = [...config.tileCopies]
  const targetTileLimits = [...tileCopies]
  return {
    ...config,
    tileCopies,
    targetTileLimits,
    allowedTileIds: tileCopies.flatMap((count, id) => count > 0 ? [id] : []),
  }
}
