import { useEffect } from 'react'
import { TILE_THEMES, useTileTheme } from './TileThemeContext'
import { TileFace } from './TileFace'

interface SettingsModalProps {
  open: boolean
  onClose: () => void
}

const PREVIEW_TILES = [0, 18, 32] as const // 一万、幺鸡、发财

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
      </div>
    </div>
  )
}
