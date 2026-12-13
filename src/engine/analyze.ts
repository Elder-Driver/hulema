import { countTiles } from './counts'
import { getRuleset } from './rules/registry'
import { scoreWait } from './scoring'
import { calculateShanten, enumerateWaits } from './shanten'
import type {
  AnalysisResult,
  HandContext,
  ImprovingTile,
  Meld,
  RulesetConfig,
  SuitKey,
  TileId,
  WaitDetail,
} from './types'

const FURITEN_WARNING = '舍牌振听：听牌包含自家舍牌，仅可自摸'
const THREE_SUITS_WARNING = '当前包含万、筒、条三门，四川麻将需缺一门才能胡牌'
const SICHUAN_SUITS: readonly Exclude<SuitKey, 'z'>[] = ['m', 'p', 's']

function meldIsValid(meld: Meld, rules: RulesetConfig): boolean {
  if (!Array.isArray(meld.tiles) || (!rules.allowPon && meld.type === 'pon') || (!rules.allowKan && (meld.type === 'minkan' || meld.type === 'ankan'))) return false
  const expected = meld.type === 'minkan' || meld.type === 'ankan' ? 4 : 3
  if (meld.tiles.length !== expected || meld.tiles.some(tile => !Number.isInteger(tile) || tile < 0 || tile >= 34 || rules.tileCopies[tile] === 0)) return false
  if (meld.type === 'pon' || meld.type === 'minkan' || meld.type === 'ankan') return meld.tiles.every(tile => tile === meld.tiles[0])
  if (!rules.allowChi || meld.tiles.some(tile => tile >= 27)) return false
  const sorted = [...meld.tiles].sort((a, b) => a - b)
  return sorted[0] % 9 <= 6 && sorted[1] === sorted[0] + 1 && sorted[2] === sorted[0] + 2 && Math.floor(sorted[0] / 9) === Math.floor(sorted[2] / 9)
}

function invalid(warnings: string[], started: number): AnalysisResult {
  return {
    mode: 'invalid',
    currentShanten: 99,
    impliedMelds: 0,
    warnings,
    waits: [],
    ukeireToAdvance: [],
    discards: [],
    computeTimeMs: performance.now() - started,
  }
}

function validate(context: HandContext, rules: RulesetConfig): string | undefined {
  if (!context.handTiles || !Array.isArray(context.handTiles) || !context.melds || !Array.isArray(context.melds)) return '手牌或副露格式无效'
  if (context.melds.length > 4 || context.melds.some(meld => !meldIsValid(meld, rules))) return '副露牌型无效'
  for (const items of [context.handTiles, context.ownDiscards, context.visibleTiles]) {
    if (!Array.isArray(items) || items.some(tile => !Number.isInteger(tile) || tile < 0 || tile >= 34 || rules.tileCopies[tile] === 0)) return '牌张输入无效'
  }
  const concealedCount = context.handTiles.length
  const totalWithMelds = concealedCount + context.melds.length * 3
  if (concealedCount < 1 || totalWithMelds > 14 || concealedCount % 3 === 0) {
    return '手牌张数不符合摸牌或舍牌状态'
  }
  const allCounts = Array<number>(34).fill(0)
  for (const tile of [...context.handTiles, ...context.ownDiscards, ...context.visibleTiles, ...context.melds.flatMap(meld => meld.tiles)]) allCounts[tile] += 1
  if (allCounts.some((count, tile) => count > rules.tileCopies[tile])) return '已输入的牌超过该规则的实体牌张数'
  return undefined
}

function resolveCandidateRules(context: HandContext, baseRules: RulesetConfig): RulesetConfig[] {
  if (context.ruleset !== 'sichuan' || context.houseRules.sichuanDingque != null) {
    return [baseRules]
  }
  const meldSuits = new Set<number>()
  for (const meld of context.melds) {
    for (const tile of meld.tiles) {
      if (tile < 27) meldSuits.add(Math.floor(tile / 9))
    }
  }
  const candidates = SICHUAN_SUITS
    .filter((_, suitIdx) => !meldSuits.has(suitIdx))
    .map(suit => getRuleset('sichuan', { ...context.houseRules, sichuanDingque: suit }))
  return candidates
}

function countPresentSuits(hand: readonly number[], melds: readonly Meld[]): number {
  let mask = 0
  for (let tile = 0; tile < 27; tile += 1) {
    if (hand[tile] > 0) mask |= 1 << Math.floor(tile / 9)
  }
  for (const meld of melds) {
    for (const tile of meld.tiles) {
      if (tile < 27) mask |= 1 << Math.floor(tile / 9)
    }
  }
  return mask
}

function getEffectiveMeldCounts(concealedCount: number, explicitMeldCount: number) {
  const mode = concealedCount % 3 === 1 ? 'to-draw' : 'to-discard'
  const effectiveMeldCount = mode === 'to-draw'
    ? (13 - concealedCount) / 3
    : (14 - concealedCount) / 3
  const impliedMelds = Math.max(0, effectiveMeldCount - explicitMeldCount)
  return { mode, effectiveMeldCount, impliedMelds } as const
}

function seenCounts(context: HandContext): number[] {
  return countTiles([...context.ownDiscards, ...context.visibleTiles, ...context.melds.flatMap(meld => meld.tiles)])
}

function remainingCopy(rules: RulesetConfig, hand: readonly number[], seen: readonly number[], tile: TileId): number {
  return Math.max(0, rules.tileCopies[tile] - hand[tile] - seen[tile])
}

function improvementsForRules(
  hand: readonly number[],
  candidateRules: readonly RulesetConfig[],
  seen: readonly number[],
  effectiveMeldCount: number,
  current: number,
): ImprovingTile[] {
  const byTile = new Map<TileId, ImprovingTile>()
  for (const rules of candidateRules) {
    for (let tile = 0; tile < 34; tile += 1) {
      if (!rules.tileCopies[tile] || (rules.targetTileLimits[tile] === 0 && !rules.defaultLaiziIds.includes(tile))) continue
      const remaining = remainingCopy(rules, hand, seen, tile)
      if (!remaining || hand[tile] >= 4) continue
      const drawn = [...hand]
      drawn[tile] += 1
      if (calculateShanten(drawn, rules, effectiveMeldCount).shanten < current) {
        if (!byTile.has(tile)) byTile.set(tile, { tile, remaining })
      }
    }
  }
  return [...byTile.values()].sort((a, b) => a.tile - b.tile)
}

function attachWaitScores(
  waits: Array<{ tile: TileId; remaining: number; isKaraten: boolean }>,
  hand: readonly number[],
  explicitMelds: readonly Meld[],
  rules: RulesetConfig,
  impliedMelds: number,
): WaitDetail[] {
  return waits.map(wait => ({
    ...wait,
    score: scoreWait(hand, wait.tile, explicitMelds, rules, impliedMelds),
  }))
}

function collectWaits(
  hand: readonly number[],
  candidateRules: readonly RulesetConfig[],
  seen: readonly number[],
  explicitMelds: readonly Meld[],
  effectiveMeldCount: number,
  impliedMelds: number,
): WaitDetail[] {
  const merged = new Map<TileId, WaitDetail>()
  for (const rules of candidateRules) {
    if (calculateShanten(hand, rules, effectiveMeldCount).shanten !== 0) continue
    const rawWaits = enumerateWaits(hand, rules, seen, effectiveMeldCount)
    const scored = attachWaitScores(rawWaits, hand, explicitMelds, rules, impliedMelds)
    for (const w of scored) {
      const prev = merged.get(w.tile)
      if (!prev || (w.score?.multiplier ?? 1) > (prev.score?.multiplier ?? 1)) {
        merged.set(w.tile, w)
      }
    }
  }
  return [...merged.values()].sort((a, b) => a.tile - b.tile)
}

function bestShantenAcross(
  hand: readonly number[],
  candidateRules: readonly RulesetConfig[],
  effectiveMeldCount: number,
): number {
  if (!candidateRules.length) return 99
  return Math.min(...candidateRules.map(rules => calculateShanten(hand, rules, effectiveMeldCount).shanten))
}

export function analyzeHand(context: HandContext): AnalysisResult {
  const started = performance.now()
  const baseRules = getRuleset(context.ruleset, context.houseRules)
  const error = validate(context, baseRules)
  if (error) return invalid([error], started)

  const candidateRules = resolveCandidateRules(context, baseRules)
  if (!candidateRules.length) return invalid(['已碰杠包含万、筒、条三门，四川麻将需缺一门才能胡牌'], started)

  const hand = countTiles(context.handTiles)
  const seen = seenCounts(context)
  const { mode, effectiveMeldCount, impliedMelds } = getEffectiveMeldCounts(
    context.handTiles.length,
    context.melds.length,
  )

  const currentShanten = bestShantenAcross(hand, candidateRules, effectiveMeldCount)
  const warnings: string[] = []
  const waits = mode === 'to-draw' && currentShanten === 0
    ? collectWaits(hand, candidateRules, seen, context.melds, effectiveMeldCount, impliedMelds)
    : []
  const maxMultiplier = waits.length
    ? Math.max(...waits.map(w => w.score?.multiplier ?? 1))
    : undefined

  const ownDiscardSet = new Set(context.ownDiscards)
  if (context.ruleset === 'riichi' && waits.some(wait => ownDiscardSet.has(wait.tile))) warnings.push(FURITEN_WARNING)
  if (context.ruleset === 'guobiao' && mode === 'to-draw' && currentShanten === 0 && waits.length > 0 && waits.every(w => (w.score?.fan ?? 0) < 8)) {
    warnings.push('当前牌型不足 8 番（国标麻将需满 8 番起胡）')
  }
  if (context.ruleset === 'sichuan') {
    if (context.houseRules.sichuanDingque) {
      const dingqueHeld = context.handTiles.some(tile => tile < 27 && Math.floor(tile / 9) === ['m', 'p', 's'].indexOf(context.houseRules.sichuanDingque!))
      if (dingqueHeld) warnings.push('手牌仍有定缺门牌，优先打出定缺门牌')
    } else if (countPresentSuits(hand, context.melds) === 0b111) {
      warnings.push(THREE_SUITS_WARNING)
    }
  }

  const ukeireToAdvance = mode === 'to-draw' && currentShanten > 0
    ? improvementsForRules(hand, candidateRules, seen, effectiveMeldCount, currentShanten)
    : []
  const discards = mode === 'to-discard' ? rankDiscards(context, baseRules, hand, seen) : []
  return {
    mode,
    currentShanten,
    impliedMelds,
    maxMultiplier,
    warnings,
    waits,
    ukeireToAdvance,
    discards,
    computeTimeMs: performance.now() - started,
  }
}

export function rankDiscards(context: HandContext): AnalysisResult['discards']
export function rankDiscards(context: HandContext, rules: RulesetConfig, hand?: number[], seen?: number[]): AnalysisResult['discards']
export function rankDiscards(context: HandContext, rulesArg?: RulesetConfig, handArg?: number[], seenArg?: number[]): AnalysisResult['discards'] {
  const baseRules = rulesArg ?? getRuleset(context.ruleset, context.houseRules)
  const validation = rulesArg ? undefined : validate(context, baseRules)
  if (validation) return []
  const candidateRules = resolveCandidateRules(context, baseRules)
  if (!candidateRules.length) return []

  const hand = handArg ?? countTiles(context.handTiles)
  const seen = seenArg ?? seenCounts(context)
  const { effectiveMeldCount, impliedMelds } = getEffectiveMeldCounts(
    context.handTiles.length,
    context.melds.length,
  )
  const options = new Map<TileId, AnalysisResult['discards'][number]>()
  const dingqueIndex = context.ruleset === 'sichuan' && context.houseRules.sichuanDingque
    ? ['m', 'p', 's'].indexOf(context.houseRules.sichuanDingque)
    : -1
  const hadThreeSuits = context.ruleset === 'sichuan' &&
    context.houseRules.sichuanDingque == null &&
    countPresentSuits(hand, context.melds) === 0b111

  const minimum = Math.min(...context.handTiles.map(tile => {
    const afterDiscard = [...hand]
    afterDiscard[tile] -= 1
    return bestShantenAcross(afterDiscard, candidateRules, effectiveMeldCount)
  }))

  for (const tile of new Set(context.handTiles)) {
    const afterDiscard = [...hand]
    afterDiscard[tile] -= 1
    const seenAfterDiscard = [...seen]
    seenAfterDiscard[tile] += 1
    const shantenAfter = bestShantenAcross(afterDiscard, candidateRules, effectiveMeldCount)
    const activeRulesForAfter = candidateRules.filter(
      r => calculateShanten(afterDiscard, r, effectiveMeldCount).shanten === shantenAfter,
    )
    const ukeireTypes = improvementsForRules(afterDiscard, activeRulesForAfter, seenAfterDiscard, effectiveMeldCount, shantenAfter)
    const tags: string[] = []
    const waits = shantenAfter === 0
      ? collectWaits(afterDiscard, activeRulesForAfter, seenAfterDiscard, context.melds, effectiveMeldCount, impliedMelds)
      : undefined
    const maxMultiplier = waits?.length
      ? Math.max(...waits.map(w => w.score?.multiplier ?? 1))
      : undefined

    if (baseRules.id === 'riichi' && waits?.some(wait => wait.tile === tile || context.ownDiscards.includes(wait.tile))) {
      tags.push('舍牌后振听')
    }
    const isDingque = dingqueIndex >= 0 && tile < 27 && Math.floor(tile / 9) === dingqueIndex
    if (isDingque) tags.push('优先打定缺门')
    if (hadThreeSuits && countPresentSuits(afterDiscard, context.melds) !== 0b111) {
      tags.push('达成缺一门')
    }

    options.set(tile, {
      discardTile: tile,
      shantenAfter,
      isReceding: shantenAfter > minimum,
      ukeireTotal: ukeireTypes.reduce((sum, item) => sum + item.remaining, 0),
      ukeireTypes,
      tags,
      waits,
      maxMultiplier,
    })
  }
  return [...options.values()].sort((a, b) => {
    const aDingque = a.tags.includes('优先打定缺门') ? 1 : 0
    const bDingque = b.tags.includes('优先打定缺门') ? 1 : 0
    const aAchieves = a.tags.includes('达成缺一门') ? 1 : 0
    const bAchieves = b.tags.includes('达成缺一门') ? 1 : 0
    return bDingque - aDingque || bAchieves - aAchieves || a.shantenAfter - b.shantenAfter || b.ukeireTotal - a.ukeireTotal || a.discardTile - b.discardTile
  })
}
