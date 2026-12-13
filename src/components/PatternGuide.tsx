import { parseMpsz } from '../engine/mpsz'
import type { MeldType, RulesetId } from '../engine/types'
import { PATTERN_GUIDES } from '../data/patterns'
import { TileFace } from './TileFace'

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

interface PatternGuideProps {
  ruleset: RulesetId
  onChangeRuleset: (id: RulesetId) => void
}

export function PatternGuide({ ruleset, onChangeRuleset }: PatternGuideProps) {
  const patterns = PATTERN_GUIDES[ruleset]

  return (
    <main className="workspace">
      <section className="rule-bar" aria-label="图鉴玩法选择">
        <div className="rule-pills" role="group" aria-label="麻将规则">
          {RULESETS.map(item => (
            <button
              key={item.id}
              type="button"
              className={`pill-btn ${ruleset === item.id ? 'is-active' : ''}`}
              onClick={() => onChangeRuleset(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </section>

      <section className="pattern-grid" aria-label="胡牌牌型图鉴">
        {patterns.map(pattern => {
          const handTiles = parseMpsz(pattern.handMpsz).tiles
          return (
            <article key={pattern.name} className="pattern-card">
              <div className="pattern-head">
                <div className="pattern-title-wrap">
                  <h3>{pattern.name}</h3>
                  <span className="max-mult-badge">{pattern.badge}</span>
                </div>
              </div>
              <p className="pattern-desc">{pattern.desc}</p>
              <div className="pattern-tiles" aria-label={`${pattern.name}牌型示例`}>
                {handTiles.map((tile, idx) => (
                  <span key={`${tile}-${idx}`} className="mj-tile mj-tile-xs">
                    <TileFace tile={tile} />
                  </span>
                ))}
                {pattern.melds?.map((meld, mIdx) => (
                  <span key={mIdx} className="pattern-meld-box">
                    <span className="pattern-meld-tag">{MELD_NAMES[meld.type]}</span>
                    {meld.tiles.map((t, tIdx) => (
                      <span key={tIdx} className="mj-tile mj-tile-xs">
                        <TileFace tile={t} />
                      </span>
                    ))}
                  </span>
                ))}
              </div>
            </article>
          )
        })}
      </section>
    </main>
  )
}
