import { createContext, useContext, useState, type ReactNode } from 'react'

export type TileThemeId = 'china' | 'classic' | 'hongkong' | 'taiwan'

export const TILE_THEMES: ReadonlyArray<{ id: TileThemeId; name: string }> = [
  { id: 'china', name: '中式牌面' },
  { id: 'taiwan', name: '台式牌面' },
  { id: 'hongkong', name: '港式牌面' },
  { id: 'classic', name: '日本牌面' },
]

const TILE_FILES: readonly string[] = [
  'Man1.svg', 'Man2.svg', 'Man3.svg',
  'Man4.svg', 'Man5.svg', 'Man6.svg',
  'Man7.svg', 'Man8.svg', 'Man9.svg',
  'Pin1.svg', 'Pin2.svg', 'Pin3.svg',
  'Pin4.svg', 'Pin5.svg', 'Pin6.svg',
  'Pin7.svg', 'Pin8.svg', 'Pin9.svg',
  'Sou1.svg', 'Sou2.svg', 'Sou3.svg',
  'Sou4.svg', 'Sou5.svg', 'Sou6.svg',
  'Sou7.svg', 'Sou8.svg', 'Sou9.svg',
  'Ton.svg', 'Nan.svg', 'Shaa.svg',
  'Pei.svg', 'Haku.svg', 'Hatsu.svg', 'Chun.svg',
]

const STORAGE_KEY = 'hulema:tileTheme'

function isTileThemeId(value: string | null): value is TileThemeId {
  return value === 'china' || value === 'classic' || value === 'hongkong' || value === 'taiwan'
}

function readStoredTileTheme(): TileThemeId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return isTileThemeId(raw) ? raw : 'china'
  } catch {
    return 'china'
  }
}

export function getTileSvgPath(tile: number, theme: TileThemeId): string {
  const file = TILE_FILES[tile]
  if (!file) return ''
  return theme === 'classic' ? `/tiles/${file}` : `/tiles/${theme}/${file}`
}

interface TileThemeContextValue {
  tileTheme: TileThemeId
  setTileTheme: (theme: TileThemeId) => void
}

const TileThemeContext = createContext<TileThemeContextValue>({
  tileTheme: 'china',
  setTileTheme: () => {},
})

export function TileThemeProvider({ children }: { children: ReactNode }) {
  const [tileTheme, setTileThemeState] = useState<TileThemeId>(readStoredTileTheme)

  const setTileTheme = (next: TileThemeId) => {
    setTileThemeState(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // ignore storage errors in restricted environments
    }
  }

  return (
    <TileThemeContext.Provider value={{ tileTheme, setTileTheme }}>
      {children}
    </TileThemeContext.Provider>
  )
}

export function useTileTheme(): TileThemeContextValue {
  return useContext(TileThemeContext)
}
