import { LINES, START, STATIONS, type LineId } from './data'

/** The network map, as SVG text: the page shows it live, and the lit sign on the hall's end wall
 * uses a picture of the same drawing. */

export const MAP_W = 1780
export const MAP_H = 1000

/** Every stop on the way, where it lies: north is up. Small ones are only passed through. */
const PASS: [string, string, number, number, 'n' | 's' | 'e' | 'w'][] = [
  ['荃灣', 'Tsuen Wan', 420, 180, 'w'], ['太子', 'Prince Edward', 800, 398, 'e'], ['油麻地', 'Yau Ma Tei', 800, 505, 'e'],
  ['金鐘', 'Admiralty', 800, 840, 's'], ['堅尼地城', 'Kennedy Town', 150, 840, 's'], ['上環', 'Sheung Wan', 500, 840, 'n'],
  ['灣仔', 'Wan Chai', 940, 840, 'n'], ['銅鑼灣', 'Causeway Bay', 1085, 840, 's'], ['北角', 'North Point', 1235, 840, 'n'], ['柴灣', 'Chai Wan', 1665, 840, 's'],
]
const AT: Record<string, [number, number, 'n' | 's' | 'e' | 'w']> = {
  tsimshatsui: [800, 636, 'e'],
  pokersim: [800, 562, 'w'],
  urbanflow: [800, 448, 'w'],
  splatforge: [675, 265, 'w'],
  tickforge: [650, 840, 's'],
  scholarlens: [330, 840, 's'],
  highwater: [1490, 840, 'n'],
}

export const PATHS: Record<LineId, string> = {
  tsuenwan: 'M420 180H575Q590 180 601 191L789 379Q800 390 800 405V765Q800 780 789 788L748 818Q735 826 720 826H650',
  island: 'M150 840H1665',
}

const INK = '#1d2023'
const esc = (s: string) => s.replace(/&/g, '&amp;')

export function mapSvg({ here, live = false, visited = new Set<string>(), fonts = '' }: { here?: string; live?: boolean; visited?: Set<string>; fonts?: string }) {
  const lines = Object.values(LINES)
    .map((l) => `<path d="${PATHS[l.id]}" fill="none" stroke="${l.color}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('')
  const trains = live
    ? Object.values(LINES)
        .map((l, i) => `<g class="mv"><rect x="-20" y="-6" width="40" height="12" rx="5" fill="#fff" stroke="${l.color}" stroke-width="3"/><animateMotion dur="${9 + i * 1.7}s" begin="${-i * 2.3}s" repeatCount="indefinite" rotate="auto" keyPoints="0;1;1;0;0" keyTimes="0;.46;.5;.96;1" calcMode="linear" path="${PATHS[l.id]}"/></g>`)
        .join('')
    : ''
  const name = (x: number, y: number, side: string, zh: string, en: string, k: number, extra = '') => {
    const d = 30 * k
    const dx = side === 'e' ? d + 6 : side === 'w' ? -d - 6 : 0
    const anchor = side === 'e' ? 'start' : side === 'w' ? 'end' : 'middle'
    const zy = side === 'n' ? y - (extra ? 96 : 66) * k : side === 's' ? y + 58 * k : y + (extra ? -6 : 4)
    const line = (dy: number, size: number, font: string, w: number, fill: string, s: string) => `<text x="${x + dx}" y="${zy + dy}" text-anchor="${anchor}" font-family="${font}" font-weight="${w}" font-size="${size}" fill="${fill}">${esc(s)}</text>`
    return line(0, 37 * k, 'StationSong,serif', 700, INK, zh) + line(29 * k, 25 * k, 'StationSans,sans-serif', 600, INK, en) + (extra ? line(29 * k + 31, 28, 'StationSans,sans-serif', 700, '#b3261e', extra) : '')
  }
  const passed = PASS.map(([zh, en, x, y, side]) => `<circle cx="${x}" cy="${y}" r="8" fill="#fff" stroke="#6b7480" stroke-width="3.5"/><g opacity=".62">${name(x, y, side, zh, en, 0.62)}</g>`).join('')
  const stops = [START, ...STATIONS].map((s) => {
    const [x, y, side] = AT[s.id]
    const c = LINES[s.line].color
    if (s === START) return `<circle cx="${x}" cy="${y}" r="15" fill="${INK}" stroke="#fff" stroke-width="5"/><circle cx="${x}" cy="${y}" r="25" fill="none" stroke="${INK}" stroke-width="3.5" class="pulse"/>${name(x, y, side, s.zh, s.en, 0.8)}<text x="${x + 215}" y="${y + 26}" font-family="StationSans,sans-serif" font-weight="600" font-size="22" fill="#545b64">You are here</text>`
    const seen = visited.has(s.id) ? `<path d="M${x - 8} ${y}l6 6 10-11" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : ''
    const attrs = live ? `class="stop" data-id="${s.id}" role="button" tabindex="0" aria-label="${esc(s.project)}, at ${esc(s.en)} station"` : ''
    const hit = side === 'w' ? [x - 285, y - 54, 320, 108] : side === 'n' ? [x - 125, y - 140, 250, 175] : [x - 125, y - 34, 250, 172]
    return `<g ${attrs}><rect x="${hit[0]}" y="${hit[1]}" width="${hit[2]}" height="${hit[3]}" rx="14" class="hit" fill="#fff" fill-opacity="0"/><circle cx="${x}" cy="${y}" r="17" fill="${c}" stroke="#fff" stroke-width="5"/><circle cx="${x}" cy="${y}" r="20" fill="none" stroke="${INK}" stroke-width="2.5"/>${seen}${name(x, y, side, s.zh, s.en, 1, s.project)}${s.id === here ? `<circle cx="${x}" cy="${y}" r="32" fill="none" stroke="${INK}" stroke-width="4" class="pulse"/>` : ''}</g>`
  }).join('')
  const badge = (id: LineId, x: number, y: number) => {
    const l = LINES[id]
    const w = Math.max(l.zh.length * 27, l.en.length * 11.4) + 34
    return `<g><rect x="${x}" y="${y}" width="${w}" height="66" rx="8" fill="${l.color}"/><text x="${x + 17}" y="${y + 32}" font-family="StationSong,serif" font-weight="700" font-size="26" fill="#fff">${l.zh}</text><text x="${x + 17}" y="${y + 54}" font-family="StationSans,sans-serif" font-weight="600" font-size="18.5" fill="#fff">${l.en}</text></g>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_W} ${MAP_H}" width="${MAP_W}" height="${MAP_H}" ${live ? 'role="group" aria-label="Map of projects. Each station is a project."' : ''}>${fonts ? `<style>${fonts}</style>` : ''}
<rect width="${MAP_W}" height="${MAP_H}" fill="#fbfbf8"/>
<path transform="translate(0 44)" d="M0 640C160 612 300 668 470 640S690 622 800 634 1010 660 1180 628 1500 640 ${MAP_W} 598V716C1600 706 1440 742 1240 716S960 696 800 702 560 722 420 706 160 716 0 694Z" fill="#cfe3ec"/>
<text x="1130" y="728" font-family="StationSong,serif" font-weight="700" font-size="25" fill="#7ba0b3">維多利亞港</text><text x="1268" y="727" font-family="StationSans,sans-serif" font-weight="600" font-size="22" fill="#7ba0b3">Victoria Harbour</text>
<text x="1180" y="330" font-family="StationSong,serif" font-weight="700" font-size="34" fill="#c3c8cd">九龍</text><text x="1262" y="329" font-family="StationSans,sans-serif" font-weight="600" font-size="28" fill="#c3c8cd">Kowloon</text>
<rect width="${MAP_W}" height="104" fill="#16202e"/>
<text x="48" y="66" font-family="StationSong,serif" font-weight="700" font-size="46" fill="#fff">路綫圖</text>
<text x="206" y="64" font-family="StationSans,sans-serif" font-weight="600" font-size="37" fill="#fff">System map</text>
<text x="${MAP_W - 48}" y="64" text-anchor="end" font-family="StationSans,sans-serif" font-weight="400" font-size="29" fill="#cbd5e1">Pick a stop</text>
${lines}${trains}
${badge('tsuenwan', 860, 160)}${badge('island', 1560, 895)}
${passed}${stops}</svg>`
}
