import type { Counts34, TileCounts } from './counts'
import { assertTileCounts } from './counts'
import type { RulesetConfig, TileId } from './types'

export type WinningPattern = 'standard' | 'seven-pairs' | 'kokushi' | 'four-hongzhong'

export interface ShantenResult {
  shanten: number
  patterns: WinningPattern[]
}

interface Component {
  tiles: readonly number[]
}

type LocalCosts = number[][]

const TERMINALS_AND_HONORS: readonly TileId[] = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]
const localCostCache = new Map<string, LocalCosts>()
const MAX_CACHE_ENTRIES = 100_000

function componentsFor(length: number, sequences: boolean): Component[] {
  const components: Component[] = []
  for (let rank = 0; rank < length; rank += 1) {
    components.push({ tiles: [rank, rank, rank] })
  }
  if (sequences) {
    for (let start = 0; start <= length - 3; start += 1) {
      components.push({ tiles: [start, start + 1, start + 2] })
    }
  }
  return components
}

function getLocalCosts(
  hand: Counts34,
  limits: readonly number[],
  offset: number,
  length: number,
  maxGroups: number,
  components: readonly Component[],
): LocalCosts {
  const handPart = Array.from({ length }, (_, i) => hand[offset + i])
  const limitPart = Array.from({ length }, (_, i) => limits[offset + i])
  const key = `${maxGroups}:${handPart.join('')}:${limitPart.join('')}:${components.length}`
  const cached = localCostCache.get(key)
  if (cached) return cached

  const best = Array.from({ length: maxGroups + 1 }, () => [Infinity, Infinity])
  const used = Array<number>(length).fill(0)

  const record = (groups: number) => {
    let noPairMissing = 0
    for (let rank = 0; rank < length; rank += 1) {
      noPairMissing += Math.max(0, used[rank] - handPart[rank])
    }
    best[groups][0] = Math.min(best[groups][0], noPairMissing)

    for (let rank = 0; rank < length; rank += 1) {
      if (used[rank] + 2 > limitPart[rank]) continue
      const pairMissing = noPairMissing
        - Math.max(0, used[rank] - handPart[rank])
        + Math.max(0, used[rank] + 2 - handPart[rank])
      best[groups][1] = Math.min(best[groups][1], pairMissing)
    }
  }

  const visit = (firstComponent: number, groups: number) => {
    record(groups)
    if (groups === maxGroups) return

    for (let index = firstComponent; index < components.length; index += 1) {
      const component = components[index]
      const additions = Array<number>(length).fill(0)
      for (const rank of component.tiles) additions[rank] += 1
      if (additions.some((count, rank) => used[rank] + count > limitPart[rank])) continue
      for (let rank = 0; rank < length; rank += 1) used[rank] += additions[rank]
      visit(index, groups + 1)
      for (let rank = 0; rank < length; rank += 1) used[rank] -= additions[rank]
    }
  }

  visit(0, 0)
  if (localCostCache.size >= MAX_CACHE_ENTRIES) localCostCache.clear()
  localCostCache.set(key, best)
  return best
}

function minimumStandardMissing(
  naturalCounts: Counts34,
  rules: RulesetConfig,
  meldCount: number,
): number {
  const groupsNeeded = 4 - meldCount
  const parts = [
    { offset: 0, length: 9, sequences: true },
    { offset: 9, length: 9, sequences: true },
    { offset: 18, length: 9, sequences: true },
    { offset: 27, length: 7, sequences: false },
  ] as const
  let merged = Array.from({ length: groupsNeeded + 1 }, () => [Infinity, Infinity])
  merged[0][0] = 0

  for (const part of parts) {
    const local = getLocalCosts(
      naturalCounts,
      rules.targetTileLimits,
      part.offset,
      part.length,
      groupsNeeded,
      componentsFor(part.length, part.sequences),
    )
    const next = Array.from({ length: groupsNeeded + 1 }, () => [Infinity, Infinity])
    for (let currentGroups = 0; currentGroups <= groupsNeeded; currentGroups += 1) {
      for (let currentPair = 0; currentPair <= 1; currentPair += 1) {
        const currentCost = merged[currentGroups][currentPair]
        if (!Number.isFinite(currentCost)) continue
        for (let localGroups = 0; localGroups + currentGroups <= groupsNeeded; localGroups += 1) {
          for (let localPair = 0; localPair + currentPair <= 1; localPair += 1) {
            const localCost = local[localGroups][localPair]
            if (!Number.isFinite(localCost)) continue
            const groups = currentGroups + localGroups
            const pair = currentPair + localPair
            next[groups][pair] = Math.min(next[groups][pair], currentCost + localCost)
          }
        }
      }
    }
    merged = next
  }
  return merged[groupsNeeded][1]
}

function getNaturalCounts(counts: Counts34, rules: RulesetConfig): { natural: TileCounts; wildcards: number } {
  const natural = Array.from(counts)
  let wildcards = 0
  for (const wildcard of rules.defaultLaiziIds) {
    wildcards += natural[wildcard]
    natural[wildcard] = 0
  }
  return { natural, wildcards }
}

function toShanten(missing: number, wildcards: number): number {
  if (!Number.isFinite(missing)) return 99
  return Math.max(0, missing - wildcards) - 1
}

export function calculateSevenPairsShanten(counts: Counts34, rules: RulesetConfig): number {
  assertTileCounts(counts)
  if (!rules.allowSevenPairs) return 99
  const { natural, wildcards } = getNaturalCounts(counts, rules)
  let state = Array<number>(15).fill(Infinity)
  state[0] = 0

  for (let tile = 0; tile < 34; tile += 1) {
    const limit = rules.targetTileLimits[tile]
    if (limit < 2) continue
    const choices = limit >= 4 && rules.sevenPairsAllowQuad ? [0, 2, 4] : [0, 2]
    const next = Array<number>(15).fill(Infinity)
    for (let pairs = 0; pairs <= 14; pairs += 1) {
      if (!Number.isFinite(state[pairs])) continue
      for (const targetCopies of choices) {
        if (targetCopies > limit || pairs + targetCopies > 14) continue
        const addedPairs = targetCopies / 2
        const missing = Math.max(0, targetCopies - natural[tile])
        next[pairs + addedPairs] = Math.min(next[pairs + addedPairs], state[pairs] + missing)
      }
    }
    state = next
  }
  return toShanten(state[7], wildcards)
}

function calculateKokushiShanten(natural: Counts34, wildcards: number, rules: RulesetConfig): number {
  if (!rules.allowKokushi) return 99
  for (const tile of TERMINALS_AND_HONORS) {
    if (rules.targetTileLimits[tile] < 1) return 99
  }

  let missing = 0
  let hasPair = false
  let pairCompletion = Infinity
  for (const tile of TERMINALS_AND_HONORS) {
    missing += Math.max(0, 1 - natural[tile])
    if (natural[tile] >= 2) hasPair = true
    if (rules.targetTileLimits[tile] >= 2) {
      pairCompletion = Math.min(pairCompletion, Math.max(0, 2 - natural[tile]))
    }
  }
  if (!hasPair) missing += pairCompletion
  return toShanten(missing, wildcards)
}

export function calculateShanten(counts: Counts34, rules: RulesetConfig, meldCount = 0): ShantenResult {
  assertTileCounts(counts)
  if (!Number.isInteger(meldCount) || meldCount < 0 || meldCount > 4) {
    throw new RangeError('meldCount must be an integer from 0 to 4')
  }

  const { natural, wildcards } = getNaturalCounts(counts, rules)
  const candidates: Array<{ pattern: WinningPattern; shanten: number }> = [
    {
      pattern: 'standard',
      shanten: toShanten(minimumStandardMissing(natural, rules, meldCount), wildcards),
    },
  ]

  if (meldCount === 0 && rules.allowSevenPairs) {
    candidates.push({ pattern: 'seven-pairs', shanten: calculateSevenPairsShanten(counts, rules) })
  }
  if (meldCount === 0 && rules.allowKokushi) {
    candidates.push({ pattern: 'kokushi', shanten: calculateKokushiShanten(natural, wildcards, rules) })
  }
  if (rules.id === 'hongzhong' && rules.houseRules.hzFourHongzhongInstantWin && counts[33] === 4) {
    candidates.push({ pattern: 'four-hongzhong', shanten: -1 })
  }

  const shanten = Math.min(...candidates.map((candidate) => candidate.shanten))
  return {
    shanten,
    patterns: candidates.filter((candidate) => candidate.shanten === shanten).map((candidate) => candidate.pattern),
  }
}

export function enumerateWaits(
  counts: Counts34,
  rules: RulesetConfig,
  visibleCounts: Counts34,
  meldCount = 0,
): Array<{ tile: TileId; remaining: number; isKaraten: boolean }> {
  assertTileCounts(counts, 'concealed counts')
  assertTileCounts(visibleCounts, 'visible counts')
  if (calculateShanten(counts, rules, meldCount).shanten !== 0) return []

  const waits: Array<{ tile: TileId; remaining: number; isKaraten: boolean }> = []
  const wildcards = new Set(rules.defaultLaiziIds)
  for (let tile = 0; tile < 34; tile += 1) {
    if (rules.tileCopies[tile] === 0 || counts[tile] >= rules.tileCopies[tile]) continue
    if (rules.targetTileLimits[tile] === 0 && !wildcards.has(tile)) continue
    const afterDraw = Array.from(counts)
    afterDraw[tile] += 1
    if (calculateShanten(afterDraw, rules, meldCount).shanten !== -1) continue
    const remaining = Math.max(0, rules.tileCopies[tile] - counts[tile] - visibleCounts[tile])
    waits.push({ tile, remaining, isKaraten: remaining === 0 })
  }
  return waits
}
