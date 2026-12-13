import { useMemo, useRef, useState } from 'react'
import { analyzeHand } from './engine/analyze'
import { countTiles } from './engine/counts'
import { parseMpsz } from './engine/mpsz'
import { getRuleset } from './engine/rules/registry'
import type { HandContext, HouseRules, Meld, MeldType, RulesetId, TileId, WaitDetail } from './engine/types'
import { BrandLogo } from './components/BrandLogo'
import { PatternGuide } from './components/PatternGuide'
import { SettingsModal } from './components/SettingsModal'
import { TileFace } from './components/TileFace'
import { TileThemeProvider } from './components/TileThemeContext'
import { tileLabel, tileName } from './components/tileMeta'

const RULESETS: Array<{ id: RulesetId; name: string }> = [
  { id: 'sichuan', name: '四川血战' },
  { id: 'hongzhong', name: '红中赖子' },
  { id: 'guangdong', name: '广东麻将' },
  { id: 'guobiao', name: '国标麻将' },
  { id: 'riichi', name: '日本立直' },
]

const MELD_NAMES: Record<MeldType, string> = {
  chi: '吃',
  pon: '碰',
  minkan: '明杠',
  ankan: '暗杠',
}

interface TableSnapshot {
  hand: TileId[]
  melds: Meld[]
  ownDiscards: TileId[]
  houseRules: HouseRules
}

function parseLoose(text: string): TileId[] {
  if (!text.trim()) return []
  return parseMpsz(text).tiles
}

/** 摸进成 3n+2（2/5/8/11/14 张）时，前 3n+1 张排好序，刚摸的牌留在最右侧 */
function arrangeHandWithDraw(current: TileId[], drawnTile: TileId): TileId[] {
  if (current.length % 3 === 1) {
    return [...[...current].sort((a, b) => a - b), drawnTile]
  }
  return [...current, drawnTile].sort((a, b) => a - b)
}

function App() {
  const [ruleset, setRuleset] = useState<RulesetId>('sichuan')
  const [houseRules, setHouseRules] = useState<HouseRules>({ sichuanDingque: null })
  const [hand, setHand] = useState<TileId[]>([])
  const [melds, setMelds] = useState<Meld[]>([])
  const [ownDiscards, setOwnDiscards] = useState<TileId[]>([])
  const [history, setHistory] = useState<TableSnapshot[]>([])

  const [activeView, setActiveView] = useState<'analyze' | 'patterns'>('analyze')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [activeMeldMode, setActiveMeldMode] = useState<MeldType | null>(null)
  const [inputError, setInputError] = useState('')
  const [showAllDiscards, setShowAllDiscards] = useState(false)
  const [expandedDiscardTiles, setExpandedDiscardTiles] = useState<Record<number, boolean>>({})
  const analysisRef = useRef<HTMLElement | null>(null)

  const rule = useMemo(() => getRuleset(ruleset, houseRules), [ruleset, houseRules])
  const handCounts = useMemo(() => countTiles(hand), [hand])
  const seenCounts = useMemo(() => {
    const counts = Array<number>(34).fill(0)
    for (const tile of [...ownDiscards, ...melds.flatMap(m => m.tiles)]) {
      counts[tile] += 1
    }
    return counts
  }, [ownDiscards, melds])

  const maxHand = 14 - melds.length * 3
  const expectedDrawSize = 13 - melds.length * 3
  const isDiscardPhase = hand.length > 0 && hand.length % 3 === 2

  const context: HandContext = { ruleset, handTiles: hand, melds, ownDiscards, visibleTiles: [], houseRules }
  const analysis = useMemo(
    () => (hand.length || melds.length ? analyzeHand(context) : null),
    [ruleset, hand, melds, ownDiscards, houseRules],
  )

  const recommendedDiscardSet = useMemo(() => {
    const set = new Set<TileId>()
    if (!analysis || analysis.mode !== 'to-discard' || analysis.currentShanten === -1 || !analysis.discards.length) {
      return set
    }
    const top = analysis.discards[0]
    const topDingque = top.tags.includes('优先打定缺门')
    for (const opt of analysis.discards) {
      if (
        opt.shantenAfter === top.shantenAfter &&
        opt.ukeireTotal === top.ukeireTotal &&
        opt.tags.includes('优先打定缺门') === topDingque
      ) {
        set.add(opt.discardTile)
      }
    }
    return set
  }, [analysis])

  const pushHistory = () => {
    setHistory(prev => [...prev, { hand, melds, ownDiscards, houseRules }])
  }

  const undo = () => {
    if (!history.length) return
    const last = history[history.length - 1]
    setHand(last.hand)
    setMelds(last.melds)
    setOwnDiscards(last.ownDiscards)
    setHouseRules(last.houseRules)
    setHistory(prev => prev.slice(0, -1))
    setInputError('')
    setActiveMeldMode(null)
  }

  const commitMeld = (type: MeldType, tiles: TileId[]) => {
    const sorted = [...tiles].sort((a, b) => a - b)
    const isKan = type === 'minkan' || type === 'ankan'
    const validSize = tiles.length === (isKan ? 4 : 3)
    const validShape = type === 'chi'
      ? rule.allowChi && sorted[0] < 27 && Math.floor(sorted[0] / 9) === Math.floor(sorted[2] / 9) &&
        sorted[1] === sorted[0] + 1 && sorted[2] === sorted[0] + 2
      : tiles.every(t => t === tiles[0])

    if (!validSize || !validShape) {
      setInputError('请选择符合规则的牌')
      return
    }
    if (melds.length >= 4) {
      setInputError('最多只能摆 4 组碰杠')
      return
    }
    if (hand.length > 14 - (melds.length + 1) * 3) {
      setInputError('手牌太多，请先去掉对应的手牌再加')
      return
    }
    const combined = [...hand, ...ownDiscards, ...melds.flatMap(m => m.tiles), ...sorted]
    const counts = countTiles(combined)
    if (counts.some((c, t) => c > rule.tileCopies[t])) {
      setInputError('这张牌超过 4 张了，请检查手牌')
      return
    }
    pushHistory()
    setMelds(prev => [...prev, { type, tiles: sorted }])
    setActiveMeldMode(null)
    setInputError('')
  }

  const addTile = (tile: TileId) => {
    setInputError('')
    if (activeMeldMode) {
      if (activeMeldMode === 'chi') {
        if (tile >= 27 || tile % 9 > 6) {
          setInputError('吃牌请点击顺子最小的一张（1~7）')
          return
        }
        commitMeld('chi', [tile, tile + 1, tile + 2])
      } else {
        const count = activeMeldMode === 'pon' ? 3 : 4
        commitMeld(activeMeldMode, Array<TileId>(count).fill(tile))
      }
      return
    }

    if (hand.length >= maxHand || handCounts[tile] + seenCounts[tile] >= rule.tileCopies[tile]) return
    pushHistory()
    setHand(prev => arrangeHandWithDraw(prev, tile))
  }

  const removeHandTile = (index: number) => {
    pushHistory()
    setHand(prev => prev.filter((_, idx) => idx !== index).sort((a, b) => a - b))
  }

  const discardTileFromHand = (tile: TileId) => {
    const idx = hand.lastIndexOf(tile)
    if (idx === -1) return
    pushHistory()
    setHand(prev => prev.filter((_, i) => i !== idx).sort((a, b) => a - b))
    setOwnDiscards(prev => [...prev, tile])
    setShowAllDiscards(false)
  }

  const changeRuleset = (id: RulesetId) => {
    const nextHouseRules: HouseRules = id === 'sichuan' ? { sichuanDingque: null } : {}
    const nextRule = getRuleset(id, nextHouseRules)
    setHand(prev => prev.filter(t => nextRule.tileCopies[t] > 0))
    setOwnDiscards(prev => prev.filter(t => nextRule.tileCopies[t] > 0))
    setMelds(prev => prev.filter(m =>
      (m.type !== 'chi' || nextRule.allowChi) && m.tiles.every(t => nextRule.tileCopies[t] > 0),
    ))
    setRuleset(id)
    setHouseRules(nextHouseRules)
    setActiveMeldMode(prev => (prev === 'chi' && !nextRule.allowChi ? null : prev))
    setInputError('')
  }

  const updateHouseRules = (nextHouseRules: HouseRules) => {
    const nextRule = getRuleset(ruleset, nextHouseRules)
    if (!nextRule.allowChi) {
      setMelds(prev => prev.filter(m => m.type !== 'chi'))
      setActiveMeldMode(prev => (prev === 'chi' ? null : prev))
    }
    setHouseRules(nextHouseRules)
  }

  const loadSampleHand = () => {
    if (hand.length || melds.length || ownDiscards.length) {
      pushHistory()
    }
    const dingque = houseRules.sichuanDingque
    const sample = ruleset === 'sichuan'
      ? (dingque === 'm'
        ? '123456p789123s5p'
        : dingque === 'p'
          ? '123456m789123s5m'
          : '123456m789123p5m')
      : ruleset === 'hongzhong'
        ? '123m456p789s22m1s7z'
        : ruleset === 'guobiao'
          ? '123456789m234p5p'
          : '123m56p789s11122z'
    setMelds([])
    setOwnDiscards([])
    setHand(parseLoose(sample).sort((a, b) => a - b))
    setActiveMeldMode(null)
    setInputError('')
    setShowAllDiscards(false)
  }

  const currentRulesetName = RULESETS.find(item => item.id === ruleset)?.name ?? '四川血战'

  const highlightedHandIndices = useMemo(() => {
    const indices = new Set<number>()
    for (const tile of recommendedDiscardSet) {
      const idx = hand.lastIndexOf(tile)
      if (idx !== -1) indices.add(idx)
    }
    return indices
  }, [hand, recommendedDiscardSet])

  const visibleDiscards = useMemo(() => {
    if (!analysis || !analysis.discards.length) return []
    if (showAllDiscards) return analysis.discards
    const top = analysis.discards[0]
    const topDingque = top.tags.includes('优先打定缺门')
    const tiedCount = analysis.discards.filter(
      opt =>
        opt.shantenAfter === top.shantenAfter &&
        opt.ukeireTotal === top.ukeireTotal &&
        opt.tags.includes('优先打定缺门') === topDingque,
    ).length
    return analysis.discards.slice(0, Math.max(3, tiedCount))
  }, [analysis, showAllDiscards])

  const stepLabel = (n: number) => (ruleset === 'riichi' ? `${n} 向听` : `差 ${n} 张听牌`)

  const meldButtons: MeldType[] = rule.allowChi
    ? ['chi', 'pon', 'minkan', 'ankan']
    : ['pon', 'minkan', 'ankan']

  return (
    <TileThemeProvider>
      <div className="app-frame">
        <header className="topbar">
          <a className="brand" href="#top" aria-label="胡了吗">
            <BrandLogo />
          </a>
          <nav className="top-nav" aria-label="主要功能">
            <button
              type="button"
              className={`nav-item ${activeView === 'analyze' ? 'is-active' : ''}`}
              aria-current={activeView === 'analyze' ? 'page' : undefined}
              onClick={() => setActiveView('analyze')}
            >
              手牌分析
            </button>
            <button
              type="button"
              className={`nav-item ${activeView === 'patterns' ? 'is-active' : ''}`}
              aria-current={activeView === 'patterns' ? 'page' : undefined}
              onClick={() => setActiveView('patterns')}
            >
              牌型图鉴
            </button>
            <button
              type="button"
              className="nav-icon-btn"
              aria-label="设置"
              title="设置"
              onClick={() => setSettingsOpen(true)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3.2" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </nav>
        </header>

      {activeView === 'patterns' ? (
        <PatternGuide
          ruleset={ruleset}
          onChangeRuleset={changeRuleset}
        />
      ) : (
        <main id="top" className="workspace">
          {/* 1. 玩法规则条 */}
          <section className="rule-bar" aria-label="玩法规则">
            <div className="rule-pills" role="group" aria-label="麻将规则">
              {RULESETS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`pill-btn ${ruleset === item.id ? 'is-active' : ''}`}
                  onClick={() => changeRuleset(item.id)}
                >
                  {item.name}
                </button>
              ))}
            </div>

            {ruleset === 'sichuan' && (
              <div className="sub-rule-bar" role="group" aria-label="定缺门">
                <span>定缺：</span>
                {([
                  [null, '自动'],
                  ['m', '缺万'],
                  ['p', '缺筒'],
                  ['s', '缺条'],
                ] as const).map(([suit, text]) => (
                  <button
                    key={text}
                    type="button"
                    className={`sub-pill ${(houseRules.sichuanDingque ?? null) === suit ? 'is-active' : ''}`}
                    onClick={() => updateHouseRules({ ...houseRules, sichuanDingque: suit })}
                  >
                    {text}
                  </button>
                ))}
              </div>
            )}

            {ruleset === 'hongzhong' && (
              <div className="sub-rule-bar">
                <button
                  type="button"
                  className={`sub-pill ${rule.houseRules.hzAllowSevenPairs ? 'is-active' : ''}`}
                  aria-pressed={rule.houseRules.hzAllowSevenPairs === true}
                  onClick={() => updateHouseRules({ ...houseRules, hzAllowSevenPairs: !rule.houseRules.hzAllowSevenPairs })}
                >
                  {rule.houseRules.hzAllowSevenPairs ? '✓ 允许七对' : '允许七对'}
                </button>
              </div>
            )}

            {ruleset === 'guangdong' && (
              <div className="sub-rule-bar">
                {([
                  ['tuidaohu', '推倒胡'],
                  ['jipinghu', '鸡平胡'],
                ] as const).map(([mode, text]) => (
                  <button
                    key={mode}
                    type="button"
                    className={`sub-pill ${(houseRules.gdSubMode ?? 'tuidaohu') === mode ? 'is-active' : ''}`}
                    onClick={() => updateHouseRules({ ...houseRules, gdSubMode: mode })}
                  >
                    {text}
                  </button>
                ))}
                <select
                  className="sub-select"
                  aria-label="广东赖子"
                  value={houseRules.gdGhostTile ?? ''}
                  onChange={e => updateHouseRules({
                    ...houseRules,
                    gdGhostTile: e.target.value === '' ? null : Number(e.target.value),
                  })}
                >
                  <option value="">无赖子</option>
                  {rule.allowedTileIds.map(t => (
                    <option key={t} value={t}>赖子：{tileName(t)}</option>
                  ))}
                </select>
              </div>
            )}
          </section>

          <div className="workspace-grid">
            <div className="play-column">
              {/* 2. 深翡翠绒布牌桌 */}
              <section className="table-felt" aria-label="手牌工作区">
                <div className="hand-tray" aria-label="当前手牌" aria-live="polite">
                  {hand.length === 0 ? (
                    <div className="hand-placeholder">
                      <span>点下方麻将牌</span>
                    </div>
                  ) : (
                    hand.map((tile, index) => {
                      const isDrawn = isDiscardPhase && index === hand.length - 1
                      const isRecommended = highlightedHandIndices.has(index)
                      return (
                        <button
                          key={`${tile}-${index}`}
                          type="button"
                          className={`mj-tile mj-tile-lg ${isDrawn ? 'is-drawn' : ''} ${isRecommended ? 'is-recommended' : ''}`}
                          aria-label={`移除${tileName(tile)}`}
                          onClick={() => removeHandTile(index)}
                        >
                          {isRecommended && <span className="tile-rec-tag">推荐打</span>}
                          <TileFace tile={tile} />
                          <span className="tile-remove-x" aria-hidden="true">×</span>
                        </button>
                      )
                    })
                  )}
                </div>

                {melds.length > 0 && (
                  <div className="melds-strip" aria-label={rule.allowChi ? '已摆吃碰杠' : '已摆碰杠'}>
                    {melds.map((meld, index) => (
                      <button
                        key={index}
                        type="button"
                        className="meld-group-btn"
                        aria-label={`移除第${index + 1}组`}
                        onClick={() => {
                          pushHistory()
                          setMelds(prev => prev.filter((_, i) => i !== index))
                        }}
                      >
                        <span className="meld-tag">{MELD_NAMES[meld.type]}</span>
                        {meld.tiles.map((t, ti) => (
                          <span className="mj-tile mj-tile-xs" key={ti}>
                            <TileFace tile={t} />
                          </span>
                        ))}
                        <span aria-hidden="true"> ×</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="table-toolbar">
                  <div className="toolbar-left">
                    {meldButtons.map(type => (
                      <button
                        key={type}
                        type="button"
                        disabled={melds.length >= 4 && activeMeldMode !== type}
                        className={`felt-btn ${activeMeldMode === type ? 'is-active' : ''}`}
                        onClick={() => {
                          if (activeMeldMode === type) {
                            setActiveMeldMode(null)
                            setInputError('')
                            return
                          }
                          const limit = 14 - (melds.length + 1) * 3
                          if (hand.length > limit) {
                            setActiveMeldMode(null)
                            setInputError(`手牌已有 ${hand.length} 张，先点上方手牌去掉 ${hand.length - limit} 张后再摆${MELD_NAMES[type]}`)
                            return
                          }
                          setInputError('')
                          setActiveMeldMode(type)
                        }}
                      >
                        {MELD_NAMES[type]}
                      </button>
                    ))}
                  </div>
                  <div className="toolbar-right">
                    <span className="hand-counter">
                      {melds.length > 0 ? `${hand.length}/${expectedDrawSize} 张` : `${hand.length} 张`}
                    </span>
                    <button type="button" className="felt-btn" disabled={!history.length} onClick={undo}>
                      撤销
                    </button>
                    <button type="button" className="felt-btn" onClick={loadSampleHand}>
                      试一手
                    </button>
                    <button
                      type="button"
                      className="felt-btn"
                      disabled={!hand.length && !melds.length && !ownDiscards.length}
                      onClick={() => {
                        pushHistory()
                        setHand([])
                        setMelds([])
                        setOwnDiscards([])
                        setActiveMeldMode(null)
                        setInputError('')
                      }}
                    >
                      清空
                    </button>
                  </div>
                </div>
              </section>

              {/* 3. 常驻 9 列一排麻将键盘 */}
              <section className="picker-card" aria-label="选择牌张">
                {activeMeldMode && (
                  <div className="picker-banner is-special">
                    <span>
                      {activeMeldMode === 'chi'
                        ? '点下方顺子最小的那张牌完成吃牌'
                        : `点下方任意 1 张牌完成${MELD_NAMES[activeMeldMode]}`}
                    </span>
                    <button
                      type="button"
                      className="sub-pill"
                      onClick={() => {
                        setActiveMeldMode(null)
                        setInputError('')
                      }}
                    >
                      取消
                    </button>
                  </div>
                )}

                {inputError && (
                  <p className="warning-banner" role="alert" style={{ marginTop: 0, marginBottom: 10 }}>
                    ⚠ {inputError}
                  </p>
                )}

                <div className="picker-groups">
                  {[0, 1, 2, 3].map(suit => {
                    const tiles = rule.allowedTileIds.filter(t => Math.floor(t / 9) === suit)
                    if (!tiles.length) return null
                    return (
                      <div className="picker-group" key={suit}>
                        <div className="tile-picker">
                          {tiles.map(tile => {
                            const usedTotal = handCounts[tile] + seenCounts[tile]
                            const disabled = activeMeldMode
                              ? melds.length >= 4 ||
                                (activeMeldMode === 'chi'
                                  ? tile >= 27 || tile % 9 > 6 ||
                                    handCounts[tile] + seenCounts[tile] >= rule.tileCopies[tile] ||
                                    handCounts[tile + 1] + seenCounts[tile + 1] >= rule.tileCopies[tile + 1] ||
                                    handCounts[tile + 2] + seenCounts[tile + 2] >= rule.tileCopies[tile + 2]
                                  : usedTotal + (activeMeldMode === 'pon' ? 3 : 4) > rule.tileCopies[tile])
                              : hand.length >= maxHand || usedTotal >= rule.tileCopies[tile]

                            return (
                              <button
                                key={tile}
                                type="button"
                                className="mj-tile mj-tile-picker"
                                disabled={disabled}
                                aria-label={`加入${tileName(tile)}，已有 ${usedTotal} 张`}
                                onClick={() => addTile(tile)}
                              >
                                <TileFace tile={tile} />
                                {handCounts[tile] > 0 && !activeMeldMode && (
                                  <span className="picker-badge">{handCounts[tile]}</span>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            </div>

            <div className="detail-column">
              {/* 4. 牌效分析结果区 */}
              {!analysis || analysis.mode === 'invalid' ? (
                <section ref={analysisRef} className="analysis-panel analysis-empty" aria-label="牌效分析结果" aria-live="polite">
                  <p className="empty-hint">
                    {hand.length === 0
                      ? '选牌后显示听牌与打法'
                      : hand.length % 3 === 0
                        ? '再选 1 张即可算听牌'
                        : analysis?.warnings[0] ?? '选牌后显示听牌与打法'}
                  </p>
                </section>
              ) : (
                <section ref={analysisRef} className="analysis-panel" aria-label="牌效分析结果" aria-live="polite">
                  <div className="result-header">
                    <div className="result-title-group">
                      <h2>
                        {analysis.currentShanten === -1
                          ? '胡了'
                          : analysis.mode === 'to-discard'
                            ? '推荐打法'
                            : analysis.currentShanten === 0
                              ? `已听牌 · 听 ${analysis.waits.length} 种共 ${analysis.waits.reduce((sum, w) => sum + w.remaining, 0)} 张`
                              : stepLabel(analysis.currentShanten)}
                      </h2>
                      {analysis.mode === 'to-draw' && analysis.currentShanten === 0 && analysis.maxMultiplier != null && (
                        <span className="max-mult-badge">
                          {ruleset === 'guobiao'
                            ? `最高 ${analysis.maxMultiplier} 番`
                            : `最高胡 ${analysis.maxMultiplier} 倍`}
                        </span>
                      )}
                    </div>
                    {analysis.impliedMelds > 0 && (
                      <span className="result-sub">
                        按已{rule.allowChi ? '吃碰杠' : '碰杠'} {analysis.impliedMelds} 组估算（倍数仅计当前手牌）
                      </span>
                    )}
                  </div>

                  {analysis.warnings.map(warning => (
                    <p className="warning-banner" key={warning}>⚠ {warning}</p>
                  ))}

                  {analysis.mode === 'to-draw' && analysis.currentShanten === 0 && (
                    <div className="wait-grid">
                      {analysis.waits.length ? analysis.waits.map(wait => {
                        const mult = wait.score?.multiplier ?? 1
                        const isMax = analysis.maxMultiplier != null && mult === analysis.maxMultiplier && analysis.maxMultiplier > 1
                        return (
                          <div
                            key={wait.tile}
                            className={`wait-chip ${wait.isKaraten ? 'is-dead' : ''} ${isMax && !wait.isKaraten ? 'is-max' : ''}`}
                            aria-label={`${tileName(wait.tile)}，最多剩余${wait.remaining}张，${wait.score?.label ?? `${mult} 倍`}`}
                          >
                            <span className="mj-tile mj-tile-sm">
                              <TileFace tile={wait.tile} />
                            </span>
                            <span className="wait-count">{wait.isKaraten ? '0 张(已打完)' : `剩 ${wait.remaining} 张`}</span>
                            {wait.score && (
                              <>
                                <span className={`wait-mult ${isMax ? 'is-max' : ''}`}>
                                  {wait.score.label}
                                </span>
                                <span className="wait-yaku">{wait.score.yaku.join('·')}</span>
                              </>
                            )}
                          </div>
                        )
                      }) : (
                        <p className="result-sub">听牌已全部打完（绝张已空）。</p>
                      )}
                    </div>
                  )}

                  {analysis.mode === 'to-draw' && analysis.currentShanten > 0 && (
                    <div className="wait-grid">
                      {analysis.ukeireToAdvance.length ? analysis.ukeireToAdvance.map(item => (
                        <div
                          key={item.tile}
                          className="wait-chip"
                          aria-label={`${tileName(item.tile)}，最多剩余${item.remaining}张`}
                        >
                          <span className="mj-tile mj-tile-sm">
                            <TileFace tile={item.tile} />
                          </span>
                          <span className="wait-count">剩 {item.remaining} 张</span>
                        </div>
                      )) : (
                        <p className="result-sub">暂无可用进张。</p>
                      )}
                    </div>
                  )}

                  {analysis.mode === 'to-discard' && analysis.currentShanten !== -1 && (
                    <>
                      <div className="discard-cards">
                        {visibleDiscards.map((option, index) => {
                          const isBest = recommendedDiscardSet.has(option.discardTile)
                          const items = option.waits ?? option.ukeireTypes
                          const expanded = expandedDiscardTiles[option.discardTile] === true
                          const shownItems = expanded ? items : items.slice(0, 10)
                          return (
                            <article
                              key={option.discardTile}
                              className={`discard-card ${isBest ? 'is-best' : ''}`}
                            >
                              <div className="discard-left">
                                <span className="discard-rank">{index + 1}</span>
                                <span className="mj-tile mj-tile-sm">
                                  <TileFace tile={option.discardTile} />
                                </span>
                              </div>
                              <div className="discard-info">
                                <div className="discard-title-row">
                                  <strong>
                                    打{tileLabel(option.discardTile)}
                                  </strong>
                                  <span className="discard-state-text">
                                    {option.shantenAfter === -1
                                      ? '胡牌'
                                      : option.shantenAfter === 0
                                        ? '听牌'
                                        : stepLabel(option.shantenAfter)}
                                  </span>
                                  {isBest && <span className="rec-mark">推荐</span>}
                                  {option.maxMultiplier != null && (
                                    <span className="mult-inline">
                                      最高 {option.maxMultiplier} {ruleset === 'guobiao' ? '番' : '倍'}
                                    </span>
                                  )}
                                  {option.tags.map(tag => (
                                    <span className="tag-inline" key={tag}>{tag}</span>
                                  ))}
                                </div>
                                <span className="discard-summary">
                                  {option.waits
                                    ? `听 ${option.waits.length} 种 · 共 ${option.ukeireTotal} 张`
                                    : `摸这 ${items.length} 种更好 · 共 ${option.ukeireTotal} 张`}
                                </span>
                                {items.length > 0 && (
                                  <div className="mini-waits-row">
                                    {shownItems.map(item => {
                                      const waitScore = 'score' in item ? (item as WaitDetail).score : undefined
                                      return (
                                        <span
                                          key={item.tile}
                                          className={`mini-wait-item ${item.remaining === 0 ? 'is-dead' : ''}`}
                                          aria-label={`${tileName(item.tile)}，最多剩余${item.remaining}张`}
                                        >
                                          <span className="mj-tile mj-tile-xs">
                                            <TileFace tile={item.tile} />
                                          </span>
                                          <span className="mini-wait-meta">
                                            剩{item.remaining}
                                            {waitScore && (ruleset === 'guobiao' ? waitScore.fan > 0 : waitScore.multiplier > 1)
                                              ? `·${waitScore.multiplier}${ruleset === 'guobiao' ? '番' : '倍'}`
                                              : ''}
                                          </span>
                                        </span>
                                      )
                                    })}
                                    {items.length > 10 && !expanded && (
                                      <button
                                        type="button"
                                        className="show-more-btn"
                                        onClick={() => setExpandedDiscardTiles(prev => ({ ...prev, [option.discardTile]: true }))}
                                      >
                                        +{items.length - 10} 种
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                className="play-discard-btn"
                                aria-label={`打出${tileName(option.discardTile)}`}
                                onClick={() => discardTileFromHand(option.discardTile)}
                              >
                                打出
                              </button>
                            </article>
                          )
                        })}
                      </div>
                      {analysis.discards.length > visibleDiscards.length || showAllDiscards ? (
                        analysis.discards.length > 3 && (
                          <button
                            type="button"
                            className="show-more-btn"
                            onClick={() => setShowAllDiscards(v => !v)}
                          >
                            {showAllDiscards ? '收起其他打法' : `展开全部 ${analysis.discards.length} 种打法`}
                          </button>
                        )
                      ) : null}
                    </>
                  )}
                </section>
              )}

              {(hand.length > 0 || melds.length > 0) && (
                <button
                  type="button"
                  className="pattern-link-btn"
                  onClick={() => setActiveView('patterns')}
                >
                  查看{currentRulesetName}牌型图鉴 →
                </button>
              )}
            </div>
          </div>
        </main>
      )}
        <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </div>
    </TileThemeProvider>
  )
}

export default App
