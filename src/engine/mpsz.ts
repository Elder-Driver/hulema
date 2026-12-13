import type { AkaFives, ParsedMpsz, SuitKey, TileId } from './types'

export const TILE_TYPE_COUNT = 34
export const SUITS: readonly SuitKey[] = ['m', 'p', 's', 'z']

const SUIT_OFFSETS: Record<SuitKey, number> = { m: 0, p: 9, s: 18, z: 27 }
const EMPTY_AKA: Required<AkaFives> = { m: 0, p: 0, s: 0 }

export function tileId(suit: SuitKey, rank: number): TileId {
  const maxRank = suit === 'z' ? 7 : 9
  if (!Number.isInteger(rank) || rank < 1 || rank > maxRank) {
    throw new RangeError(`Invalid ${suit} tile rank: ${rank}`)
  }
  return SUIT_OFFSETS[suit] + rank - 1
}

export function tileSuit(tile: TileId): SuitKey {
  assertTileId(tile)
  if (tile < 9) return 'm'
  if (tile < 18) return 'p'
  if (tile < 27) return 's'
  return 'z'
}

export function tileRank(tile: TileId): number {
  assertTileId(tile)
  return tile < 27 ? tile % 9 + 1 : tile - 27 + 1
}

export function parseMpsz(input: string): ParsedMpsz {
  const compact = input.replace(/\s+/g, '')
  const counts = Array<number>(TILE_TYPE_COUNT).fill(0)
  const akaFives: Required<AkaFives> = { ...EMPTY_AKA }
  let cursor = 0

  while (cursor < compact.length) {
    const digitStart = cursor
    while (cursor < compact.length && /\d/.test(compact[cursor])) cursor += 1
    if (cursor === digitStart) throw new SyntaxError(`Expected tile ranks at position ${cursor}`)

    const suit = compact[cursor] as SuitKey
    if (!SUITS.includes(suit)) throw new SyntaxError(`Expected a suit after tile ranks at position ${cursor}`)
    cursor += 1

    for (const digit of compact.slice(digitStart, cursor - 1)) {
      const red = digit === '0'
      if (red && suit === 'z') throw new SyntaxError('Red fives are only valid in numbered suits')
      const rank = red ? 5 : Number(digit)
      const maxRank = suit === 'z' ? 7 : 9
      if (rank < 1 || rank > maxRank) throw new SyntaxError(`Invalid ${suit} tile rank: ${digit}`)
      const id = tileId(suit, rank)
      counts[id] += 1
      if (counts[id] > 4) throw new RangeError(`More than four copies of ${suit}${rank}`)
      if (red && suit !== 'z') akaFives[suit] += 1
    }
  }

  return {
    tiles: counts.flatMap((count, id) => Array<TileId>(count).fill(id)),
    akaFives,
  }
}

export function formatMpsz(tiles: readonly TileId[], aka: AkaFives = {}): string {
  const counts = Array<number>(TILE_TYPE_COUNT).fill(0)
  for (const tile of tiles) {
    assertTileId(tile)
    counts[tile] += 1
    if (counts[tile] > 4) throw new RangeError(`More than four copies of tile ${tile}`)
  }

  const akaFives = { ...EMPTY_AKA, ...aka }
  for (const suit of ['m', 'p', 's'] as const) {
    const redCount = akaFives[suit]
    if (!Number.isInteger(redCount) || redCount < 0 || redCount > counts[tileId(suit, 5)]) {
      throw new RangeError(`Invalid ${suit} red five count`)
    }
  }

  let result = ''
  for (const suit of SUITS) {
    const first = SUIT_OFFSETS[suit]
    const ranks = suit === 'z' ? 7 : 9
    let digits = ''
    for (let rank = 1; rank <= ranks; rank += 1) {
      const id = first + rank - 1
      const redCount = rank === 5 && suit !== 'z' ? akaFives[suit] : 0
      digits += '0'.repeat(redCount)
      digits += String(rank).repeat(counts[id] - redCount)
    }
    if (digits) result += `${digits}${suit}`
  }
  return result
}

export function assertTileId(tile: number): asserts tile is TileId {
  if (!Number.isInteger(tile) || tile < 0 || tile >= TILE_TYPE_COUNT) {
    throw new RangeError(`Tile id must be an integer from 0 to 33, received ${tile}`)
  }
}
