import type { Counts34 } from './counts'
import type { Meld, RulesetConfig, TileId, WaitScore } from './types'

interface MeldUnit {
  kind: 'triplet' | 'sequence'
  tiles: [TileId, TileId, TileId]
  concealed: boolean
  hasWildcard: boolean
}

interface StandardDecomposition {
  melds: MeldUnit[]
  pairTile: TileId
  pairHasWildcard: boolean
}

const YAOJIU_RANKS = new Set([0, 8])
const JIANG_RANKS = new Set([1, 4, 7]) // 2, 5, 8

function isTerminal(tile: TileId): boolean {
  return tile < 27 && YAOJIU_RANKS.has(tile % 9)
}

function isTerminalOrHonor(tile: TileId): boolean {
  return tile >= 27 || YAOJIU_RANKS.has(tile % 9)
}

function cloneCounts(arr: Counts34): number[] {
  return Array.from(arr)
}

/**
 * 递归分解标准和牌（k 组面子 + 1 雀头），支持赖子替牌。
 * 为避免组合爆炸，对候选结果做去重或数量上限保护。
 */
function decomposeStandard(
  countsAfterWin: Counts34,
  rules: RulesetConfig,
  explicitMelds: readonly Meld[],
  impliedMelds: number,
): StandardDecomposition[] {
  const wildSet = new Set(rules.defaultLaiziIds)
  const natural = cloneCounts(countsAfterWin)
  let wildcards = 0
  for (const w of wildSet) {
    wildcards += natural[w]
    natural[w] = 0
  }

  const concealedNeeded = 4 - explicitMelds.length - impliedMelds
  if (concealedNeeded < 0) return []

  const explicitUnits: MeldUnit[] = explicitMelds.map(m => ({
    kind: m.type === 'chi' ? 'sequence' : 'triplet',
    tiles: [m.tiles[0], m.tiles[1], m.tiles[2]],
    concealed: m.type === 'ankan',
    hasWildcard: false,
  }))

  const results: StandardDecomposition[] = []
  const MAX_RESULTS = 64

  function search(
    rem: number[],
    wild: number,
    chosen: MeldUnit[],
    pairTile: TileId | null,
    pairHasWildcard: boolean,
  ) {
    if (results.length >= MAX_RESULTS) return

    // 找到第一个 > 0 的自然牌
    let first = -1
    for (let i = 0; i < 34; i += 1) {
      if (rem[i] > 0) {
        first = i
        break
      }
    }

    if (first === -1) {
      // 所有自然牌已耗尽，用剩余赖子补齐雀头和/或刻子
      const meldsLeft = concealedNeeded - chosen.length
      if (meldsLeft < 0) return
      const neededForPair = pairTile === null ? 2 : 0
      if (wild !== meldsLeft * 3 + neededForPair) return

      // 选择一个最有利的虚拟牌（优先用现有牌的同花色或红中/白板）
      let fallbackTile: TileId = rules.allowedTileIds[0] ?? 0
      for (const t of rules.allowedTileIds) {
        if (countsAfterWin[t] > 0 && !wildSet.has(t)) {
          fallbackTile = t
          break
        }
      }

      const extraMelds: MeldUnit[] = []
      for (let k = 0; k < meldsLeft; k += 1) {
        extraMelds.push({
          kind: 'triplet',
          tiles: [fallbackTile, fallbackTile, fallbackTile],
          concealed: true,
          hasWildcard: true,
        })
      }

      results.push({
        melds: [...explicitUnits, ...chosen, ...extraMelds],
        pairTile: pairTile ?? fallbackTile,
        pairHasWildcard: pairTile === null ? true : pairHasWildcard,
      })
      return
    }

    const canAddMeld = chosen.length < concealedNeeded

    // 1. 将 first 作为雀头
    if (pairTile === null && rules.targetTileLimits[first] >= 2) {
      const needWild = Math.max(0, 2 - rem[first])
      if (needWild <= wild) {
        const take = Math.min(2, rem[first])
        rem[first] -= take
        search(rem, wild - needWild, chosen, first, needWild > 0)
        rem[first] += take
      }
    }

    if (!canAddMeld) return

    // 2. 将 first 作为刻子
    if (rules.targetTileLimits[first] >= 3) {
      const needWild = Math.max(0, 3 - rem[first])
      if (needWild <= wild) {
        const take = Math.min(3, rem[first])
        rem[first] -= take
        chosen.push({
          kind: 'triplet',
          tiles: [first, first, first],
          concealed: true,
          hasWildcard: needWild > 0,
        })
        search(rem, wild - needWild, chosen, pairTile, pairHasWildcard)
        chosen.pop()
        rem[first] += take
      }
    }

    // 3. 将 first 放入顺子（仅限数牌）
    if (first < 27) {
      const suitBase = Math.floor(first / 9) * 9
      const rank = first % 9
      for (const startOffset of [0, -1, -2]) {
        const s = rank + startOffset
        if (s < 0 || s > 6) continue
        const t1 = suitBase + s
        const t2 = t1 + 1
        const t3 = t1 + 2
        // 避免重复：当 startOffset < 0 时，前面的自然牌必已为 0，仅在有赖子填补时合法
        if (rules.targetTileLimits[t1] < 1 || rules.targetTileLimits[t2] < 1 || rules.targetTileLimits[t3] < 1) {
          continue
        }
        const need1 = rem[t1] > 0 ? 0 : 1
        const need2 = rem[t2] > 0 ? 0 : 1
        const need3 = rem[t3] > 0 ? 0 : 1
        const needWild = need1 + need2 + need3
        if (needWild > wild) continue

        if (need1 === 0) rem[t1] -= 1
        if (need2 === 0) rem[t2] -= 1
        if (need3 === 0) rem[t3] -= 1
        chosen.push({
          kind: 'sequence',
          tiles: [t1, t2, t3],
          concealed: true,
          hasWildcard: needWild > 0,
        })
        search(rem, wild - needWild, chosen, pairTile, pairHasWildcard)
        chosen.pop()
        if (need1 === 0) rem[t1] += 1
        if (need2 === 0) rem[t2] += 1
        if (need3 === 0) rem[t3] += 1
      }
    }
  }

  search(natural, wildcards, [], null, false)
  return results
}

function checkSevenPairs(countsAfterWin: Counts34, rules: RulesetConfig): { ok: boolean; quads: number } {
  if (!rules.allowSevenPairs) return { ok: false, quads: 0 }
  const wildSet = new Set(rules.defaultLaiziIds)
  let wildcards = 0
  let oddNatural = 0
  let total = 0
  let quads = 0
  for (let t = 0; t < 34; t += 1) {
    total += countsAfterWin[t]
    if (wildSet.has(t)) {
      wildcards += countsAfterWin[t]
    } else {
      if (countsAfterWin[t] % 2 === 1) oddNatural += 1
      if (countsAfterWin[t] === 4) quads += 1
    }
  }
  if (total !== 14) return { ok: false, quads: 0 }
  if (wildcards < oddNatural || (wildcards - oddNatural) % 2 !== 0) return { ok: false, quads: 0 }
  if (!rules.sevenPairsAllowQuad) {
    for (let t = 0; t < 34; t += 1) {
      if (!wildSet.has(t) && countsAfterWin[t] > 2) return { ok: false, quads: 0 }
    }
  }
  return { ok: true, quads }
}

function checkKokushi(countsAfterWin: Counts34, rules: RulesetConfig): boolean {
  if (!rules.allowKokushi) return false
  const terminalsAndHonors = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]
  let total = 0
  let hasPair = false
  for (let t = 0; t < 34; t += 1) total += countsAfterWin[t]
  if (total !== 14) return false
  for (const t of terminalsAndHonors) {
    if (countsAfterWin[t] < 1) return false
    if (countsAfterWin[t] >= 2) hasPair = true
  }
  return hasPair
}

function getKnownSuitStats(
  countsAfterWin: Counts34,
  explicitMelds: readonly Meld[],
  wildSet: Set<TileId>,
) {
  let suitMask = 0
  let hasHonors = false
  let hasTerminalsOrHonors = false
  let allTerminals = true
  let allHonors = true

  const inspect = (tile: TileId) => {
    if (wildSet.has(tile)) return
    if (tile >= 27) {
      hasHonors = true
      hasTerminalsOrHonors = true
      allTerminals = false
    } else {
      suitMask |= 1 << Math.floor(tile / 9)
      allHonors = false
      if (isTerminal(tile)) hasTerminalsOrHonors = true
      else allTerminals = false
    }
  }

  for (let t = 0; t < 34; t += 1) {
    if (countsAfterWin[t] > 0) inspect(t)
  }
  for (const m of explicitMelds) {
    for (const t of m.tiles) inspect(t)
  }

  const singleNumberSuit = suitMask !== 0 && (suitMask & (suitMask - 1)) === 0
  const isQingYiSe = singleNumberSuit && !hasHonors
  const isHunYiSe = singleNumberSuit && hasHonors

  return { isQingYiSe, isHunYiSe, hasHonors, hasTerminalsOrHonors, allTerminals, allHonors }
}

function countRoots(countsAfterWin: Counts34, explicitMelds: readonly Meld[]): number {
  const combined = cloneCounts(countsAfterWin)
  for (const m of explicitMelds) {
    for (const t of m.tiles) combined[t] += 1
  }
  let roots = 0
  for (let t = 0; t < 34; t += 1) {
    if (combined[t] >= 4) roots += 1
  }
  return roots
}

function scoreSichuan(
  countsAfterWin: Counts34,
  explicitMelds: readonly Meld[],
  rules: RulesetConfig,
  impliedMelds: number,
  decomps: StandardDecomposition[],
  sevenPairs: { ok: boolean; quads: number },
): WaitScore {
  const effectiveMelds = explicitMelds.length + impliedMelds
  const roots = countRoots(countsAfterWin, explicitMelds)
  const { isQingYiSe, hasTerminalsOrHonors } = getKnownSuitStats(countsAfterWin, explicitMelds, new Set())
  const isJinkoudiao = effectiveMelds === 4
  const isShibaLuohan =
    explicitMelds.length === 4 &&
    explicitMelds.every(m => m.type === 'minkan' || m.type === 'ankan')
  const candidates: WaitScore[] = []

  const build = (fan: number, yaku: string[]): WaitScore => {
    const capped = rules.houseRules.sichuanMaxFan != null
      ? Math.min(fan, rules.houseRules.sichuanMaxFan)
      : fan
    const multiplier = 2 ** capped
    const list = yaku.length ? yaku : ['平胡']
    return {
      fan: capped,
      multiplier,
      yaku: list,
      label: `${multiplier} 倍`,
    }
  }

  if (sevenPairs.ok && effectiveMelds === 0) {
    let all258Seven = true
    for (let t = 0; t < 34; t += 1) {
      if (countsAfterWin[t] > 0 && (t >= 27 || !JIANG_RANKS.has(t % 9))) {
        all258Seven = false
        break
      }
    }
    let fan = (all258Seven ? 4 : 2) + roots
    const yaku = [all258Seven ? '将七对' : roots > 0 ? '龙七对' : '七对']
    if (isQingYiSe) {
      fan += 2
      yaku.unshift('清一色')
    }
    if (!all258Seven && !hasTerminalsOrHonors) {
      fan += 1
      yaku.push('断幺九')
    }
    if (roots > 1) yaku.push(`${roots}根`)
    else if (roots === 1) yaku.push('带根')
    candidates.push(build(fan, yaku))
  }

  for (const d of decomps) {
    let fan = 0
    const yaku: string[] = []

    const allTriplets = d.melds.every(m => m.kind === 'triplet')
    const all258 = impliedMelds === 0 &&
      d.melds.every(m => m.kind === 'triplet' && m.tiles[0] < 27 && JIANG_RANKS.has(m.tiles[0] % 9)) &&
      d.pairTile < 27 && JIANG_RANKS.has(d.pairTile % 9)

    if (isQingYiSe && impliedMelds === 0) {
      fan += 2
      yaku.push('清一色')
    }

    if (isShibaLuohan) {
      if (all258) {
        fan += 4
        yaku.push('十八罗汉', '将对')
      } else {
        fan += 2
        yaku.push('十八罗汉')
      }
    } else if (isJinkoudiao) {
      // 川麻无吃牌，4 组碰/杠单钓为金钩钓；若全为 2/5/8 则为将金钩钓（将对3番+金钩钓1番=4番）
      if (all258) {
        fan += 4
        yaku.push('将对', '金钩钓')
      } else {
        fan += 2
        yaku.push('金钩钓', '对对胡')
      }
    } else if (all258) {
      fan += 3
      yaku.push('将对')
    } else if (allTriplets && impliedMelds === 0) {
      fan += 1
      yaku.push('对对胡')
    }

    if (impliedMelds === 0) {
      const allGroupsHave19 =
        isTerminal(d.pairTile) &&
        d.melds.every(m => m.tiles.some(isTerminal))
      if (allGroupsHave19) {
        fan += 2
        yaku.push('带幺九')
      } else if (!hasTerminalsOrHonors && !all258) {
        fan += 1
        yaku.push('断幺九')
      }
    }

    if (roots > 0) {
      fan += roots
      yaku.push(roots > 1 ? `${roots}根` : '带根')
    }

    candidates.push(build(fan, yaku))
  }

  if (!candidates.length) return build(0, ['平胡'])
  return candidates.sort((a, b) => b.multiplier - a.multiplier || b.fan - a.fan)[0]
}

function scoreHongzhong(
  countsAfterWin: Counts34,
  explicitMelds: readonly Meld[],
  rules: RulesetConfig,
  impliedMelds: number,
  decomps: StandardDecomposition[],
  sevenPairs: { ok: boolean; quads: number },
): WaitScore {
  const effectiveMelds = explicitMelds.length + impliedMelds
  const wildSet = new Set(rules.defaultLaiziIds)
  const noHongzhong = countsAfterWin[33] === 0
  const fourHongzhong = countsAfterWin[33] === 4
  const { isQingYiSe } = getKnownSuitStats(countsAfterWin, explicitMelds, wildSet)
  const candidates: WaitScore[] = []

  const build = (fan: number, yaku: string[]): WaitScore => {
    const multiplier = 2 ** fan
    const list = yaku.length ? yaku : ['平胡']
    return {
      fan,
      multiplier,
      yaku: list,
      label: `${multiplier} 倍`,
    }
  }

  if (fourHongzhong) {
    candidates.push(build(2, ['四红中']))
  }

  if (sevenPairs.ok && effectiveMelds === 0) {
    let fan = sevenPairs.quads > 0 ? 3 : 2
    const yaku = [sevenPairs.quads > 0 ? '豪华七对' : '七对']
    if (isQingYiSe) {
      fan += 2
      yaku.unshift('清一色')
    }
    if (noHongzhong) {
      fan += 1
      yaku.push('无红中')
    }
    candidates.push(build(fan, yaku))
  }

  for (const d of decomps) {
    let fan = 0
    const yaku: string[] = []
    if (isQingYiSe && impliedMelds === 0) {
      fan += 2
      yaku.push('清一色')
    }
    if (impliedMelds === 0 && d.melds.every(m => m.kind === 'triplet')) {
      fan += 1
      yaku.push('碰碰胡')
    }
    if (noHongzhong) {
      fan += 1
      yaku.push('无红中')
    }
    candidates.push(build(fan, yaku))
  }

  if (!candidates.length) return build(noHongzhong ? 1 : 0, noHongzhong ? ['无红中'] : ['平胡'])
  return candidates.sort((a, b) => b.multiplier - a.multiplier || b.fan - a.fan)[0]
}

function riichiMultiplier(fan: number): { multiplier: number; tier: string } {
  if (fan >= 13) return { multiplier: 32, tier: '役满' }
  if (fan >= 11) return { multiplier: 24, tier: '三倍满' }
  if (fan >= 8) return { multiplier: 16, tier: '倍满' }
  if (fan >= 6) return { multiplier: 12, tier: '跳满' }
  if (fan >= 4) return { multiplier: 8, tier: '满贯' }
  if (fan === 3) return { multiplier: 4, tier: '3 番' }
  if (fan === 2) return { multiplier: 2, tier: '2 番' }
  if (fan === 1) return { multiplier: 1, tier: '1 番' }
  return { multiplier: 1, tier: '0 番' }
}

function scoreRiichi(
  countsAfterWin: Counts34,
  winningTile: TileId,
  explicitMelds: readonly Meld[],
  rules: RulesetConfig,
  impliedMelds: number,
  decomps: StandardDecomposition[],
  sevenPairs: { ok: boolean; quads: number },
  isKokushi: boolean,
): WaitScore {
  const effectiveMelds = explicitMelds.length + impliedMelds
  const isMenzen = effectiveMelds === 0 || (impliedMelds === 0 && explicitMelds.every(m => m.type === 'ankan'))
  const { isQingYiSe, isHunYiSe, hasTerminalsOrHonors, allTerminals, allHonors } = getKnownSuitStats(
    countsAfterWin,
    explicitMelds,
    new Set(),
  )

  const build = (fan: number, yaku: string[]): WaitScore => {
    const { multiplier, tier } = riichiMultiplier(fan)
    const list = yaku.length ? yaku : ['需立直/自摸']
    return {
      fan,
      multiplier,
      yaku: list,
      label: fan >= 4 ? `${tier} · ${multiplier} 倍` : fan > 0 ? `${fan} 番 · ${multiplier} 倍` : '无役 · 1 倍',
    }
  }

  if (isKokushi && effectiveMelds === 0) {
    return build(13, ['国士无双'])
  }

  const candidates: WaitScore[] = []

  if (sevenPairs.ok && effectiveMelds === 0) {
    let fan = 2
    const yaku = ['七对子']
    if (isQingYiSe) {
      fan += 6
      yaku.unshift('清一色')
    } else if (isHunYiSe) {
      fan += 3
      yaku.unshift('混一色')
    }
    if (!hasTerminalsOrHonors) {
      fan += 1
      yaku.push('断幺九')
    }
    candidates.push(build(fan, yaku))
  }

  for (const d of decomps) {
    // 役满检测
    if (impliedMelds === 0 && allHonors) {
      candidates.push(build(13, ['字一色']))
      continue
    }
    if (impliedMelds === 0 && allTerminals && d.melds.every(m => m.kind === 'triplet')) {
      candidates.push(build(13, ['清老头']))
      continue
    }
    if (impliedMelds === 0 && [31, 32, 33].every(dragon => d.melds.some(m => m.kind === 'triplet' && m.tiles[0] === dragon))) {
      candidates.push(build(13, ['大三元']))
      continue
    }

    let fan = 0
    const yaku: string[] = []

    const triplets = d.melds.filter(m => m.kind === 'triplet')
    const sequences = d.melds.filter(m => m.kind === 'sequence')
    const concealedTriplets = triplets.filter(m => m.concealed).length

    if (isMenzen && concealedTriplets === 4) {
      candidates.push(build(13, [d.pairTile === winningTile ? '四暗刻单骑' : '四暗刻(自摸)']))
      continue
    }

    if (impliedMelds === 0) {
      if (isQingYiSe) {
        fan += isMenzen ? 6 : 5
        yaku.push('清一色')
      } else if (isHunYiSe) {
        fan += isMenzen ? 3 : 2
        yaku.push('混一色')
      }
    }

    if (impliedMelds === 0 && triplets.length === 4) {
      fan += 2
      yaku.push('对对和')
    }
    if (concealedTriplets >= 3 && triplets.length < 4) {
      fan += 2
      yaku.push('三暗刻')
    } else if (concealedTriplets === 3 && !isMenzen) {
      fan += 2
      yaku.push('三暗刻')
    }

    if (impliedMelds === 0 && !hasTerminalsOrHonors) {
      fan += 1
      yaku.push('断幺九')
    }

    // 役牌：三元牌 + 场风/自风
    const dragonNames: Record<number, string> = { 31: '白', 32: '發', 33: '中' }
    for (const m of triplets) {
      const t = m.tiles[0]
      if (dragonNames[t]) {
        fan += 1
        yaku.push(`役牌·${dragonNames[t]}`)
      }
    }
    const roundWind = rules.houseRules.riichiRoundWind ?? 27
    const seatWind = rules.houseRules.riichiSeatWind ?? 27
    for (const m of triplets) {
      const t = m.tiles[0]
      if (t >= 27 && t <= 30) {
        if (t === roundWind && t === seatWind) {
          fan += 2
          yaku.push('双风')
        } else if (t === roundWind || t === seatWind) {
          fan += 1
          yaku.push('役牌·风')
        }
      }
    }

    // 一杯口 / 二杯口
    if (isMenzen && sequences.length >= 2) {
      const seqMap = new Map<string, number>()
      for (const s of sequences) {
        const key = s.tiles.join(',')
        seqMap.set(key, (seqMap.get(key) ?? 0) + 1)
      }
      let pairSeqs = 0
      for (const count of seqMap.values()) {
        pairSeqs += Math.floor(count / 2)
      }
      if (pairSeqs === 2) {
        fan += 3
        yaku.push('二杯口')
      } else if (pairSeqs === 1) {
        fan += 1
        yaku.push('一杯口')
      }
    }

    // 平和（门清 + 4顺子 + 非三元/役风雀头 + 两面听）
    if (
      isMenzen &&
      sequences.length === 4 &&
      d.pairTile < 31 &&
      d.pairTile !== roundWind &&
      d.pairTile !== seatWind
    ) {
      const isRyanmen = sequences.some(s => {
        const [a, , c] = s.tiles
        if (winningTile === a) return c % 9 !== 8 // 非 789 边张 7
        if (winningTile === c) return a % 9 !== 0 // 非 123 边张 3
        return false
      })
      if (isRyanmen) {
        fan += 1
        yaku.push('平和')
      }
    }

    // 纯全 / 混全
    if (impliedMelds === 0 && sequences.length > 0 && triplets.length < 4) {
      const allContainTerminal = isTerminal(d.pairTile) && d.melds.every(m => m.tiles.some(isTerminal))
      const allContainYaojiu = isTerminalOrHonor(d.pairTile) && d.melds.every(m => m.tiles.some(isTerminalOrHonor))
      if (allContainTerminal) {
        fan += isMenzen ? 3 : 2
        yaku.push('纯全带幺九')
      } else if (allContainYaojiu && !isHunYiSe) {
        fan += isMenzen ? 2 : 1
        yaku.push('混全带幺九')
      }
    }

    // 一气通贯
    if (impliedMelds === 0 && sequences.length >= 3) {
      for (const suitBase of [0, 9, 18]) {
        const has123 = sequences.some(s => s.tiles[0] === suitBase)
        const has456 = sequences.some(s => s.tiles[0] === suitBase + 3)
        const has789 = sequences.some(s => s.tiles[0] === suitBase + 6)
        if (has123 && has456 && has789) {
          fan += isMenzen ? 2 : 1
          yaku.push('一气通贯')
          break
        }
      }
    }

    // 三色同顺
    if (impliedMelds === 0 && sequences.length >= 3) {
      for (let rank = 0; rank <= 6; rank += 1) {
        const hasM = sequences.some(s => s.tiles[0] === rank)
        const hasP = sequences.some(s => s.tiles[0] === 9 + rank)
        const hasS = sequences.some(s => s.tiles[0] === 18 + rank)
        if (hasM && hasP && hasS) {
          fan += isMenzen ? 2 : 1
          yaku.push('三色同顺')
          break
        }
      }
    }

    candidates.push(build(fan, yaku))
  }

  if (!candidates.length) return build(0, ['需立直/自摸'])
  return candidates.sort((a, b) => b.fan - a.fan || b.multiplier - a.multiplier)[0]
}

function scoreGuangdong(
  countsAfterWin: Counts34,
  explicitMelds: readonly Meld[],
  rules: RulesetConfig,
  impliedMelds: number,
  decomps: StandardDecomposition[],
  sevenPairs: { ok: boolean; quads: number },
  isKokushi: boolean,
): WaitScore {
  const effectiveMelds = explicitMelds.length + impliedMelds
  const wildSet = new Set(rules.defaultLaiziIds)
  const noGhost = rules.defaultLaiziIds.length > 0 && rules.defaultLaiziIds.every(g => countsAfterWin[g] === 0)
  const { isQingYiSe, isHunYiSe, allHonors } = getKnownSuitStats(countsAfterWin, explicitMelds, wildSet)
  const candidates: WaitScore[] = []

  const build = (fan: number, yaku: string[]): WaitScore => {
    const multiplier = 2 ** fan
    const list = yaku.length ? yaku : ['平胡']
    return {
      fan,
      multiplier,
      yaku: list,
      label: `${multiplier} 倍`,
    }
  }

  if (isKokushi && effectiveMelds === 0) {
    return {
      fan: 8,
      multiplier: 256,
      yaku: ['十三幺'],
      label: '十三幺 · 256 倍',
    }
  }

  if (sevenPairs.ok && effectiveMelds === 0) {
    let fan = 4
    const yaku = ['七对']
    if (isQingYiSe) {
      fan += 4
      yaku.unshift('清一色')
    } else if (isHunYiSe) {
      fan += 2
      yaku.unshift('混一色')
    }
    if (noGhost) {
      fan += 1
      yaku.push('无鬼加倍')
    }
    candidates.push(build(fan, yaku))
  }

  for (const d of decomps) {
    let fan = 0
    const yaku: string[] = []
    if (impliedMelds === 0) {
      if (allHonors) {
        fan += 6
        yaku.push('字一色')
      } else if (isQingYiSe) {
        fan += 4
        yaku.push('清一色')
      } else if (isHunYiSe) {
        fan += 2
        yaku.push('混一色')
      }
      if (d.melds.every(m => m.kind === 'triplet')) {
        fan += 2
        yaku.push('碰碰胡')
      }
    }
    if (noGhost) {
      fan += 1
      yaku.push('无鬼加倍')
    }
    candidates.push(build(fan, yaku))
  }

  if (!candidates.length) return build(noGhost ? 1 : 0, noGhost ? ['无鬼加倍'] : ['平胡'])
  return candidates.sort((a, b) => b.multiplier - a.multiplier || b.fan - a.fan)[0]
}

const GREEN_TILES = new Set([19, 20, 21, 23, 25, 32]) // 23468条 + 發

function scoreGuobiao(
  countsAfterWin: Counts34,
  explicitMelds: readonly Meld[],
  impliedMelds: number,
  decomps: StandardDecomposition[],
  sevenPairs: { ok: boolean; quads: number },
  isKokushi: boolean,
): WaitScore {
  const effectiveMelds = explicitMelds.length + impliedMelds
  const isMenzen = effectiveMelds === 0 || (impliedMelds === 0 && explicitMelds.every(m => m.type === 'ankan'))
  const { isQingYiSe, isHunYiSe, hasHonors, hasTerminalsOrHonors, allTerminals, allHonors } = getKnownSuitStats(
    countsAfterWin,
    explicitMelds,
    new Set(),
  )

  // 统计万/筒/条/风/箭五门与4张数
  let presentSuitMask = 0
  let hasWind = false
  let hasDragon = false
  let minRank = 9
  let maxRank = 0
  let allEvenRanks = true
  let allGreen = true
  const meldTileCounts = Array<number>(34).fill(0)
  for (const m of explicitMelds) {
    for (const t of m.tiles) meldTileCounts[t] += 1
  }
  let siGuiYi = 0
  for (let t = 0; t < 34; t += 1) {
    const total = countsAfterWin[t] + meldTileCounts[t]
    if (total === 0) continue
    if (!GREEN_TILES.has(t)) allGreen = false
    if (t < 27) {
      presentSuitMask |= 1 << Math.floor(t / 9)
      const r = t % 9 + 1
      minRank = Math.min(minRank, r)
      maxRank = Math.max(maxRank, r)
      if (r % 2 !== 0) allEvenRanks = false
    } else if (t <= 30) {
      hasWind = true
      allEvenRanks = false
    } else {
      hasDragon = true
      allEvenRanks = false
    }
    const isKanMeld = explicitMelds.some(m => (m.type === 'minkan' || m.type === 'ankan') && m.tiles[0] === t)
    if (total === 4 && !isKanMeld) siGuiYi += 1
  }

  const build = (fan: number, yaku: string[]): WaitScore => {
    const list = yaku.length ? yaku : ['无番']
    return {
      fan,
      multiplier: fan,
      yaku: list,
      label: fan >= 8 ? `${fan} 番` : `${fan} 番(不够8番)`,
    }
  }

  if (isKokushi && effectiveMelds === 0) {
    return build(88, ['十三幺'])
  }

  const candidates: WaitScore[] = []

  if (sevenPairs.ok && effectiveMelds === 0) {
    let fan = 24
    const yaku = ['七对']
    let noHonor = !hasHonors
    if (isQingYiSe) {
      fan += 24
      yaku.unshift('清一色')
      noHonor = false
    } else if (isHunYiSe) {
      fan += 6
      yaku.unshift('混一色')
    }
    if (!hasTerminalsOrHonors) {
      fan += 2
      yaku.push('断幺')
      noHonor = false
    }
    if (siGuiYi > 0) {
      fan += siGuiYi * 2
      yaku.push(siGuiYi > 1 ? `四归一×${siGuiYi}` : '四归一')
    }
    if (presentSuitMask === 0b111 && hasWind && hasDragon) {
      fan += 6
      yaku.push('五门齐')
    }
    if (noHonor) {
      fan += 1
      yaku.push('无字')
    }
    candidates.push(build(fan, yaku))
  }

  for (const d of decomps) {
    let fan = 0
    const yaku: string[] = []
    const triplets = d.melds.filter(m => m.kind === 'triplet')
    const sequences = d.melds.filter(m => m.kind === 'sequence')
    const concealedTriplets = triplets.filter(m => m.concealed).length
    const windTriplets = triplets.filter(m => m.tiles[0] >= 27 && m.tiles[0] <= 30)
    const dragonTriplets = triplets.filter(m => m.tiles[0] >= 31)

    let skipPengPeng = false
    let skipMenzen = false
    let skipNoHonor = false
    let skipDuanYao = false
    let skipMissingSuit = false
    let skipDragon = false

    // 88 番
    if (impliedMelds === 0 && windTriplets.length === 4) {
      fan += 88
      yaku.push('大四喜')
      skipPengPeng = true
    } else if (impliedMelds === 0 && windTriplets.length === 3 && d.pairTile >= 27 && d.pairTile <= 30) {
      fan += 64
      yaku.push('小四喜')
    }

    if (impliedMelds === 0 && dragonTriplets.length === 3) {
      fan += 88
      yaku.push('大三元')
      skipDragon = true
    } else if (impliedMelds === 0 && dragonTriplets.length === 2 && d.pairTile >= 31) {
      fan += 64
      yaku.push('小三元')
      skipDragon = true
    }

    if (impliedMelds === 0 && allGreen) {
      fan += 88
      yaku.push('绿一色')
    }

    // 64 番
    if (impliedMelds === 0 && allHonors) {
      fan += 64
      yaku.push('字一色')
      skipPengPeng = true
    } else if (impliedMelds === 0 && allTerminals && triplets.length === 4) {
      fan += 64
      yaku.push('清幺九')
      skipPengPeng = true
      skipNoHonor = true
    }

    if (isMenzen && concealedTriplets === 4) {
      fan += 64
      yaku.push('四暗刻')
      skipPengPeng = true
      skipMenzen = true
    }

    // 24 番 & 6 番花色
    if (impliedMelds === 0) {
      if (isQingYiSe) {
        fan += 24
        yaku.push('清一色')
        skipNoHonor = true
        skipMissingSuit = true
      } else if (isHunYiSe) {
        fan += 6
        yaku.push('混一色')
        skipMissingSuit = true
      }
    }

    if (impliedMelds === 0 && allEvenRanks && triplets.length === 4) {
      fan += 24
      yaku.push('全双刻')
      skipPengPeng = true
      skipDuanYao = true
      skipNoHonor = true
    }

    // 顺子统计
    let skipYiBanGao = false
    let skipXiXiangFeng = false
    let skipLianLiu = false
    let skipLaoShao = false

    const seqBySuit: Record<number, number[]> = { 0: [], 1: [], 2: [] }
    for (const s of sequences) {
      const suit = Math.floor(s.tiles[0] / 9)
      const rank = s.tiles[0] % 9 + 1
      seqBySuit[suit].push(rank)
    }

    // 一色三同顺 (24)
    for (const suit of [0, 1, 2]) {
      const countsByRank = new Map<number, number>()
      for (const r of seqBySuit[suit]) countsByRank.set(r, (countsByRank.get(r) ?? 0) + 1)
      for (const c of countsByRank.values()) {
        if (c >= 3) {
          fan += 24
          yaku.push('一色三同顺')
          skipYiBanGao = true
        }
      }
    }

    // 清龙 (16) / 花龙 (8)
    let hasQingLong = false
    for (const suit of [0, 1, 2]) {
      const set = new Set(seqBySuit[suit])
      if (set.has(1) && set.has(4) && set.has(7)) {
        fan += 16
        yaku.push('清龙')
        hasQingLong = true
        skipLianLiu = true
        skipLaoShao = true
        break
      }
    }
    if (!hasQingLong && impliedMelds === 0) {
      const perms = [
        [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
      ]
      if (perms.some(([s1, s4, s7]) =>
        seqBySuit[s1].includes(1) && seqBySuit[s4].includes(4) && seqBySuit[s7].includes(7),
      )) {
        fan += 8
        yaku.push('花龙')
      }
    }

    // 三色三同顺 (8) / 三色三步高 (6)
    if (impliedMelds === 0 && sequences.length >= 3) {
      let hasSanSeTongShun = false
      for (let r = 1; r <= 7; r += 1) {
        if (seqBySuit[0].includes(r) && seqBySuit[1].includes(r) && seqBySuit[2].includes(r)) {
          fan += 8
          yaku.push('三色三同顺')
          hasSanSeTongShun = true
          skipXiXiangFeng = true
          break
        }
      }
      if (!hasSanSeTongShun) {
        const perms = [
          [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
        ]
        for (let r = 1; r <= 5; r += 1) {
          if (perms.some(([a, b, c]) =>
            seqBySuit[a].includes(r) && seqBySuit[b].includes(r + 1) && seqBySuit[c].includes(r + 2),
          )) {
            fan += 6
            yaku.push('三色三步高')
            break
          }
        }
      }
    }

    // 三暗刻 (16) / 双暗刻 (2)
    if (!skipMenzen && concealedTriplets === 3) {
      fan += 16
      yaku.push('三暗刻')
    } else if (concealedTriplets === 2) {
      fan += 2
      yaku.push('双暗刻')
    }

    // 全大/全中/全小 (16) / 大于五/小于五 (12)
    if (impliedMelds === 0 && !hasHonors) {
      if (minRank >= 7) {
        fan += 16
        yaku.push('全大')
        skipNoHonor = true
      } else if (minRank >= 4 && maxRank <= 6) {
        fan += 16
        yaku.push('全中')
        skipDuanYao = true
        skipNoHonor = true
      } else if (maxRank <= 3) {
        fan += 16
        yaku.push('全小')
        skipNoHonor = true
      } else if (minRank >= 6) {
        fan += 12
        yaku.push('大于五')
        skipNoHonor = true
      } else if (maxRank <= 4) {
        fan += 12
        yaku.push('小于五')
        skipNoHonor = true
      }
    }

    // 三色三节高 (8)
    const tripByRank: Record<number, Set<number>> = {}
    for (const m of triplets) {
      if (m.tiles[0] < 27) {
        const suit = Math.floor(m.tiles[0] / 9)
        const rank = m.tiles[0] % 9 + 1
        tripByRank[rank] ??= new Set()
        tripByRank[rank].add(suit)
      }
    }
    if (impliedMelds === 0 && triplets.length >= 3) {
      const perms = [
        [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
      ]
      for (let r = 1; r <= 7; r += 1) {
        if (perms.some(([a, b, c]) =>
          tripByRank[r]?.has(a) && tripByRank[r + 1]?.has(b) && tripByRank[r + 2]?.has(c),
        )) {
          fan += 8
          yaku.push('三色三节高')
          break
        }
      }
    }

    // 碰碰和 (6)
    if (impliedMelds === 0 && !skipPengPeng && triplets.length === 4) {
      fan += 6
      yaku.push('碰碰和')
    }

    // 五门齐 (6)
    if (impliedMelds === 0 && presentSuitMask === 0b111 && hasWind && hasDragon) {
      fan += 6
      yaku.push('五门齐')
    }

    // 双箭刻 (6) / 箭刻 (2)
    if (!skipDragon) {
      if (dragonTriplets.length === 2) {
        fan += 6
        yaku.push('双箭刻')
      } else if (dragonTriplets.length === 1) {
        fan += 2
        yaku.push('箭刻')
      }
    }

    // 全带幺 (4)
    if (
      impliedMelds === 0 &&
      !allHonors &&
      !(allTerminals && triplets.length === 4) &&
      isTerminalOrHonor(d.pairTile) &&
      d.melds.every(m => m.tiles.some(isTerminalOrHonor))
    ) {
      fan += 4
      yaku.push('全带幺')
    }

    // 双明杠 (4)
    if (explicitMelds.filter(m => m.type === 'minkan').length >= 2) {
      fan += 4
      yaku.push('双明杠')
    }

    // 门前清 (2)
    if (isMenzen && !skipMenzen) {
      fan += 2
      yaku.push('门前清')
    }

    // 平和 (2): 4 顺子 + 数牌雀头
    if (impliedMelds === 0 && sequences.length === 4 && d.pairTile < 27) {
      fan += 2
      yaku.push('平和')
      skipNoHonor = true
    }

    // 断幺 (2)
    if (impliedMelds === 0 && !skipDuanYao && !hasTerminalsOrHonors) {
      fan += 2
      yaku.push('断幺')
      skipNoHonor = true
    }

    // 双同刻 (2)
    for (let r = 1; r <= 9; r += 1) {
      if ((tripByRank[r]?.size ?? 0) >= 2 && !(allTerminals && triplets.length === 4)) {
        fan += 2
        yaku.push('双同刻')
        break
      }
    }

    // 四归一 (2)
    if (siGuiYi > 0) {
      fan += siGuiYi * 2
      yaku.push(siGuiYi > 1 ? `四归一×${siGuiYi}` : '四归一')
    }

    // 1 番小牌型
    if (!skipYiBanGao) {
      for (const suit of [0, 1, 2]) {
        const countsByRank = new Map<number, number>()
        for (const r of seqBySuit[suit]) countsByRank.set(r, (countsByRank.get(r) ?? 0) + 1)
        if ([...countsByRank.values()].some(c => c >= 2)) {
          fan += 1
          yaku.push('一般高')
          break
        }
      }
    }
    if (!skipXiXiangFeng) {
      for (let r = 1; r <= 7; r += 1) {
        const hit = [0, 1, 2].filter(s => seqBySuit[s].includes(r)).length
        if (hit >= 2) {
          fan += 1
          yaku.push('喜相逢')
          break
        }
      }
    }
    if (!skipLianLiu) {
      for (const suit of [0, 1, 2]) {
        const set = new Set(seqBySuit[suit])
        if ([1, 2, 3, 4].some(r => set.has(r) && set.has(r + 3))) {
          fan += 1
          yaku.push('连六')
          break
        }
      }
    }
    if (!skipLaoShao) {
      for (const suit of [0, 1, 2]) {
        const set = new Set(seqBySuit[suit])
        if (set.has(1) && set.has(7)) {
          fan += 1
          yaku.push('老少副')
          break
        }
      }
    }
    if (impliedMelds === 0 && !skipMissingSuit && !allHonors) {
      const suitCount = [0, 1, 2].filter(s => (presentSuitMask & (1 << s)) !== 0).length
      if (suitCount === 2) {
        fan += 1
        yaku.push('缺一门')
      }
    }
    if (impliedMelds === 0 && !skipNoHonor && !hasHonors) {
      fan += 1
      yaku.push('无字')
    }

    candidates.push(build(fan, yaku))
  }

  if (!candidates.length) return build(0, ['无番'])
  return candidates.sort((a, b) => b.fan - a.fan)[0]
}

export function scoreWait(
  handCountsBeforeWin: Counts34,
  winningTile: TileId,
  explicitMelds: readonly Meld[],
  rules: RulesetConfig,
  impliedMelds = 0,
): WaitScore {
  const afterWin = cloneCounts(handCountsBeforeWin)
  afterWin[winningTile] += 1

  const effectiveMelds = explicitMelds.length + impliedMelds
  const sevenPairs = effectiveMelds === 0 ? checkSevenPairs(afterWin, rules) : { ok: false, quads: 0 }
  const isKokushi = effectiveMelds === 0 ? checkKokushi(afterWin, rules) : false
  const decomps = decomposeStandard(afterWin, rules, explicitMelds, impliedMelds)

  switch (rules.id) {
    case 'sichuan':
      return scoreSichuan(afterWin, explicitMelds, rules, impliedMelds, decomps, sevenPairs)
    case 'hongzhong':
      return scoreHongzhong(afterWin, explicitMelds, rules, impliedMelds, decomps, sevenPairs)
    case 'guangdong':
      return scoreGuangdong(afterWin, explicitMelds, rules, impliedMelds, decomps, sevenPairs, isKokushi)
    case 'guobiao':
      return scoreGuobiao(afterWin, explicitMelds, impliedMelds, decomps, sevenPairs, isKokushi)
    case 'riichi':
      return scoreRiichi(afterWin, winningTile, explicitMelds, rules, impliedMelds, decomps, sevenPairs, isKokushi)
  }
}
