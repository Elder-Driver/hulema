import { getTileSvgPath, useTileTheme, type TileThemeId } from './TileThemeContext'

export function TileFace({ tile, theme }: { tile: number; theme?: TileThemeId }) {
  const { tileTheme } = useTileTheme()
  const src = getTileSvgPath(tile, theme ?? tileTheme)
  if (!src) return null
  return (
    <span className="tile-face" aria-hidden="true">
      <img className="tile-svg" src={src} alt="" draggable={false} />
    </span>
  )
}
