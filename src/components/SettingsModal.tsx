import { useEffect } from 'react'
import { TILE_THEMES, useTileTheme } from './TileThemeContext'
import { TileFace } from './TileFace'

interface SettingsModalProps {
  open: boolean
  onClose: () => void
}

const PREVIEW_TILES = [0, 9, 18, 31] as const // 一万、一筒、幺鸡、白板

const OPEN_SOURCE_CREDITS = [
  {
    label: '中式牌面（幺鸡）',
    name: 'Cangjie6 / Wikimedia Commons',
    url: 'https://commons.wikimedia.org/wiki/File:Mahjong_eg_Tsingtao.jpg',
    license: 'CC BY-SA 4.0',
  },
  {
    label: '中式 / 台式 / 港式牌面',
    name: 'samoheen/mahjong-tiles',
    url: 'https://github.com/samoheen/mahjong-tiles',
    license: 'CC0',
  },
  {
    label: '日本牌面',
    name: 'FluffyStuff/riichi-mahjong-tiles',
    url: 'https://github.com/FluffyStuff/riichi-mahjong-tiles',
    license: 'CC0',
  },
  {
    label: 'Logo 字体',
    name: 'Ma Shan Zheng',
    url: 'https://fonts.google.com/specimen/Ma+Shan+Zheng',
    license: 'OFL',
  },
] as const

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { tileTheme, setTileTheme } = useTileTheme()

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="settings-backdrop"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="settings-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className="settings-head">
          <h2 id="settings-title">设置</h2>
          <button
            type="button"
            className="settings-close"
            aria-label="关闭设置"
            onClick={onClose}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <section className="settings-section">
          <h3 className="settings-section-title">牌面样式</h3>
          <div className="tile-theme-list" role="radiogroup" aria-label="牌面样式">
            {TILE_THEMES.map(item => {
              const active = tileTheme === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`tile-theme-option ${active ? 'is-active' : ''}`}
                  onClick={() => setTileTheme(item.id)}
                >
                  <span className="tile-theme-info">
                    <span className="tile-theme-radio" aria-hidden="true" />
                    <span className="tile-theme-name">{item.name}</span>
                  </span>
                  <span className="tile-theme-preview" aria-hidden="true">
                    {PREVIEW_TILES.map(t => (
                      <span key={t} className="mj-tile mj-tile-xs">
                        <TileFace tile={t} theme={item.id} />
                      </span>
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="settings-section">
          <h3 className="settings-section-title">开源致谢</h3>
          <ul className="settings-credits-list">
            {OPEN_SOURCE_CREDITS.map(item => (
              <li key={item.name} className="settings-credit-item">
                <span className="settings-credit-label">{item.label}</span>
                <span className="settings-credit-source">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="settings-credit-link"
                  >
                    {item.name}
                  </a>
                  <span className="settings-credit-license">{item.license}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
