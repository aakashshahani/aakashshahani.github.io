import { LINES, START, STATIONS, type LineId } from './data'

/** The network map, as SVG text: the page shows it live, and the lit sign on the hall's end wall
 * uses a picture of the same drawing. */

export const MAP_W = 1780
export const MAP_H = 1000

/** The real stops that are only passed through: dots without names, so every name can be picked. */
const PASS: [number, number][] = [
  [420, 180], [800, 398], [800, 505], [800, 840], [150, 840], [500, 840], [940, 840], [1085, 840], [1235, 840], [1665, 840],
]
/** Where each stop lies: north is up. */
const AT: Record<string, [number, number, 'n' | 's' | 'e' | 'w']> = {
  clocktower: [800, 636, 'e'],
  teahouse: [800, 562, 'w'],
  neon: [800, 448, 'w'],
  stalls: [675, 265, 'w'],
  exchange: [650, 840, 's'],
  summit: [270, 840, 's'],
  seawall: [1490, 840, 'n'],
}

export const PATHS: Record<LineId, string> = {
  cross: 'M420 180H575Q590 180 601 191L789 379Q800 390 800 405V765Q800 780 789 788L748 818Q735 826 720 826H650',
  island: 'M150 840H1665',
}

/** Places with no stop of their own: their address, and what they are called. */
const OVER = [['harbour', '海濱', 'Waterfront'], ['city', '市區', 'The city'], ['races', '馬場', 'Horse racing'], ['buddha', '大佛', 'Big Buddha'], ['court', '籃球場', 'Basketball'], ['flat', '住宅', 'The flat']] as const

const INK = '#1d2023'
const esc = (s: string) => s.replace(/&/g, '&amp;')

export function mapSvg({ here, live = false, still = false, visited = new Set<string>(), fonts = '' }: { here?: string; live?: boolean; still?: boolean; visited?: Set<string>; fonts?: string }) {
  const lines = Object.values(LINES)
    .map((l) => `<path d="${PATHS[l.id]}" fill="none" stroke="${l.color}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('')
  const trains = live && !still
    ? Object.values(LINES)
        .map((l, i) => `<g class="mv"><rect x="-20" y="-6" width="40" height="12" rx="5" fill="#fff" stroke="${l.color}" stroke-width="3"/><animateMotion dur="${9 + i * 1.7}s" begin="${-i * 2.3}s" repeatCount="indefinite" rotate="auto" keyPoints="0;1;1;0;0" keyTimes="0;.46;.5;.96;1" calcMode="linear" path="${PATHS[l.id]}"/></g>`)
        .join('')
    : ''
  const name = (x: number, y: number, side: string, zh: string, s: string, what: string) => {
    const [nx, ny, anchor] = side === 'w' ? [x - 38, y + 4, 'end'] : side === 'n' ? [x, y - 72, 'middle'] : [x, y + 66, 'middle']
    return `<text x="${nx}" y="${ny}" text-anchor="${anchor}" font-weight="700" fill="${INK}"><tspan font-family="StationSong,serif" font-size="33">${zh}</tspan><tspan dx="12" font-family="StationSans,sans-serif" font-size="35">${esc(s)}</tspan></text><text x="${nx}" y="${ny + 31}" text-anchor="${anchor}" font-family="StationSans,sans-serif" font-weight="600" font-size="24" fill="#545b64">${esc(what)}</text>`
  }
  const passed = PASS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#fff" stroke="#6b7480" stroke-width="3.5"/>`).join('')
  const stops = [START, ...STATIONS].map((s) => {
    const [x, y, side] = AT[s.id]
    const c = LINES[s.line].color
    if (s === START) return `<circle cx="${x}" cy="${y}" r="15" fill="${INK}" stroke="#fff" stroke-width="5"/><circle cx="${x}" cy="${y}" r="25" fill="none" stroke="${INK}" stroke-width="3.5" class="pulse"/><text x="${x + 40}" y="${y + 9}" font-family="StationSans,sans-serif" font-weight="600" font-size="27" fill="${INK}">You are here</text>`
    const seen = visited.has(s.id) ? `<path d="M${x - 8} ${y}l6 6 10-11" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : ''
    const attrs = live ? `class="stop" data-id="${s.id}" role="button" tabindex="0" aria-label="${esc(s.name)}, ${esc(s.what)}"` : ''
    const hit = side === 'w' ? [x - 405, y - 46, 440, 92] : side === 'n' ? [x - 175, y - 122, 350, 157] : [x - 175, y - 34, 350, 146]
    return `<g ${attrs}><rect x="${hit[0]}" y="${hit[1]}" width="${hit[2]}" height="${hit[3]}" rx="14" class="hit" fill="#fff" fill-opacity="0"/><circle cx="${x}" cy="${y}" r="17" fill="${c}" stroke="#fff" stroke-width="5"/><circle cx="${x}" cy="${y}" r="20" fill="none" stroke="${INK}" stroke-width="2.5"/>${seen}${name(x, y, side, s.zh, s.name, s.what)}${s.id === here ? `<circle cx="${x}" cy="${y}" r="32" fill="none" stroke="${INK}" stroke-width="4" class="pulse"/>` : ''}</g>`
  }).join('')
  const badge = (id: LineId, x: number, y: number) => {
    const l = LINES[id]
    const w = Math.max(l.zh.length * 27, l.en.length * 11.4) + 34
    return `<g><rect x="${x}" y="${y}" width="${w}" height="66" rx="8" fill="${l.color}"/><text x="${x + 17}" y="${y + 32}" font-family="StationSong,serif" font-weight="700" font-size="26" fill="#fff">${l.zh}</text><text x="${x + 17}" y="${y + 54}" font-family="StationSans,sans-serif" font-weight="600" font-size="18.5" fill="#fff">${l.en}</text></g>`
  }
  // what no train goes to: a board of its own, and the ferry where it really crosses
  const go = (id: string, label: string) => (live ? `class="stop" data-go="${id}" role="button" tabindex="0" aria-label="${esc(label)}"` : '')
  const both = (x: number, y: number, zh: string, en: string, fill = INK) => `<text x="${x}" y="${y}" font-weight="700" fill="${fill}"><tspan font-family="StationSong,serif" font-size="30">${zh}</tspan><tspan dx="12" font-family="StationSans,sans-serif" font-size="29">${esc(en)}</tspan></text>`
  const over = `<g><text x="1108" y="190" font-family="StationSans,sans-serif" font-weight="600" font-size="25" fill="#545b64">Above ground</text><rect x="1108" y="206" width="560" height="4" fill="#1f7a6d"/>${OVER.map(([id, zh, en], i) => {
    const x = 1108 + (i % 2) * 292, y = 224 + (i >> 1) * 74
    return `<g ${go(id, en)}><rect x="${x}" y="${y}" width="280" height="62" rx="10" class="hit" fill="#fff" fill-opacity="0"/><circle cx="${x + 20}" cy="${y + 32}" r="9" fill="#1f7a6d"/>${both(x + 42, y + 42, zh, en)}</g>`
  }).join('')}</g>`
  const ferry = `<g ${go('ferry', 'Star Ferry')}><rect x="330" y="684" width="400" height="82" class="hit" fill="#fff" fill-opacity="0"/><path d="M772 660C730 700 660 730 596 806" fill="none" stroke="#1f7a6d" stroke-width="6" stroke-linecap="round" stroke-dasharray="3 14"/>${both(392, 736, '天星小輪', 'Star Ferry', '#1f5f57')}</g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_W} ${MAP_H}" width="${MAP_W}" height="${MAP_H}" ${live ? 'role="group" aria-label="Map of the subway, and of what is above ground"' : ''}>${fonts ? `<style>${fonts}</style>` : ''}
<rect width="${MAP_W}" height="${MAP_H}" fill="#fbfbf8"/>
<path transform="translate(0 44)" d="M0 640C160 612 300 668 470 640S690 622 800 634 1010 660 1180 628 1500 640 ${MAP_W} 598V716C1600 706 1440 742 1240 716S960 696 800 702 560 722 420 706 160 716 0 694Z" fill="#cfe3ec"/>
<text x="905" y="722" font-family="StationSong,serif" font-weight="700" font-size="25" fill="#7ba0b3">維多利亞港</text><text x="1043" y="721" font-family="StationSans,sans-serif" font-weight="600" font-size="22" fill="#7ba0b3">Victoria Harbour</text>
<rect width="${MAP_W}" height="104" fill="#16202e"/>
<text x="48" y="66" font-family="StationSong,serif" font-weight="700" font-size="46" fill="#fff">路綫圖</text>
<text x="206" y="64" font-family="StationSans,sans-serif" font-weight="600" font-size="37" fill="#fff">System map</text>
<text x="452" y="64" font-family="StationSans,sans-serif" font-weight="400" font-size="29" fill="#cbd5e1">Pick a stop</text>
${lines}${trains}
${badge('cross', 860, 160)}${badge('island', 1560, 895)}
${ferry}${passed}${stops}${over}</svg>`
}
