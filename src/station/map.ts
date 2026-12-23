import { experience } from '../data/content'
import { LINES, START, STATIONS, type LineId } from './data'

/** The network map, as SVG text: the page shows it live, and the lit sign on the hall's end wall
 * uses a picture of the same drawing. */

export const MAP_W = 1780
export const MAP_H = 1000

/** The real stops that are only passed through: dots without names, so every name you can pick is a project. */
const PASS: [number, number][] = [
  [420, 180], [800, 398], [800, 505], [800, 840], [150, 840], [500, 840], [940, 840], [1085, 840], [1235, 840], [1665, 840],
]
/** Where each stop lies: north is up. */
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

export function mapSvg({ here, live = false, still = false, visited = new Set<string>(), fonts = '' }: { here?: string; live?: boolean; still?: boolean; visited?: Set<string>; fonts?: string }) {
  const lines = Object.values(LINES)
    .map((l) => `<path d="${PATHS[l.id]}" fill="none" stroke="${l.color}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('')
  const trains = live && !still
    ? Object.values(LINES)
        .map((l, i) => `<g class="mv"><rect x="-20" y="-6" width="40" height="12" rx="5" fill="#fff" stroke="${l.color}" stroke-width="3"/><animateMotion dur="${9 + i * 1.7}s" begin="${-i * 2.3}s" repeatCount="indefinite" rotate="auto" keyPoints="0;1;1;0;0" keyTimes="0;.46;.5;.96;1" calcMode="linear" path="${PATHS[l.id]}"/></g>`)
        .join('')
    : ''
  const name = (x: number, y: number, side: string, s: string, what: string) => {
    const [nx, ny, anchor] = side === 'w' ? [x - 38, y + 4, 'end'] : side === 'n' ? [x, y - 72, 'middle'] : [x, y + 66, 'middle']
    return `<text x="${nx}" y="${ny}" text-anchor="${anchor}" font-family="StationSans,sans-serif" font-weight="700" font-size="40" fill="${INK}">${esc(s)}</text><text x="${nx}" y="${ny + 31}" text-anchor="${anchor}" font-family="StationSans,sans-serif" font-weight="600" font-size="24" fill="#545b64">${esc(what)}</text>`
  }
  const passed = PASS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#fff" stroke="#6b7480" stroke-width="3.5"/>`).join('')
  const stops = [START, ...STATIONS].map((s) => {
    const [x, y, side] = AT[s.id]
    const c = LINES[s.line].color
    if (s === START) return `<circle cx="${x}" cy="${y}" r="15" fill="${INK}" stroke="#fff" stroke-width="5"/><circle cx="${x}" cy="${y}" r="25" fill="none" stroke="${INK}" stroke-width="3.5" class="pulse"/><text x="${x + 40}" y="${y + 9}" font-family="StationSans,sans-serif" font-weight="600" font-size="27" fill="${INK}">You are here</text>`
    const seen = visited.has(s.id) ? `<path d="M${x - 8} ${y}l6 6 10-11" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : ''
    const attrs = live ? `class="stop" data-id="${s.id}" role="button" tabindex="0" aria-label="${esc(s.project)}, ${esc(s.what)}"` : ''
    const hit = side === 'w' ? [x - 375, y - 46, 410, 92] : side === 'n' ? [x - 165, y - 122, 330, 157] : [x - 165, y - 34, 330, 146]
    return `<g ${attrs}><rect x="${hit[0]}" y="${hit[1]}" width="${hit[2]}" height="${hit[3]}" rx="14" class="hit" fill="#fff" fill-opacity="0"/><circle cx="${x}" cy="${y}" r="17" fill="${c}" stroke="#fff" stroke-width="5"/><circle cx="${x}" cy="${y}" r="20" fill="none" stroke="${INK}" stroke-width="2.5"/>${seen}${name(x, y, side, s.project, s.what)}${s.id === here ? `<circle cx="${x}" cy="${y}" r="32" fill="none" stroke="${INK}" stroke-width="4" class="pulse"/>` : ''}</g>`
  }).join('')
  const badge = (id: LineId, x: number, y: number) => {
    const l = LINES[id]
    const w = Math.max(l.zh.length * 27, l.en.length * 11.4) + 34
    return `<g><rect x="${x}" y="${y}" width="${w}" height="66" rx="8" fill="${l.color}"/><text x="${x + 17}" y="${y + 32}" font-family="StationSong,serif" font-weight="700" font-size="26" fill="#fff">${l.zh}</text><text x="${x + 17}" y="${y + 54}" font-family="StationSans,sans-serif" font-weight="600" font-size="18.5" fill="#fff">${l.en}</text></g>`
  }
  // where he has worked, as a short line of its own: the present at the top, filled in
  const WORK = '#1f7a6d', wx = 1140, wy = 236, step = 138
  const say = (x: number, y: number, size: number, w: number, fill: string, s: string) => `<text x="${x}" y="${y}" font-family="StationSans,sans-serif" font-weight="${w}" font-size="${size}" fill="${fill}">${esc(s)}</text>`
  const work = `<g>${say(wx - 16, wy - 52, 30, 700, INK, 'Experience')}<path d="M${wx} ${wy}V${wy + step * (experience.length - 1)}" stroke="${WORK}" stroke-width="12" stroke-linecap="round"/>${experience.map((x, i) => {
    const y = wy + step * i
    return `<circle cx="${wx}" cy="${y}" r="14" fill="${x.current ? WORK : '#fff'}" stroke="${WORK}" stroke-width="6"/>${say(wx + 38, y + 10, 31, 700, INK, x.role)}${say(wx + 38, y + 42, 23, 600, '#3c434b', x.org)}${say(wx + 38, y + 72, 23, 400, '#545b64', x.period)}`
  }).join('')}</g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_W} ${MAP_H}" width="${MAP_W}" height="${MAP_H}" ${live ? 'role="group" aria-label="Map of projects. Each station is a project."' : ''}>${fonts ? `<style>${fonts}</style>` : ''}
<rect width="${MAP_W}" height="${MAP_H}" fill="#fbfbf8"/>
<path transform="translate(0 44)" d="M0 640C160 612 300 668 470 640S690 622 800 634 1010 660 1180 628 1500 640 ${MAP_W} 598V716C1600 706 1440 742 1240 716S960 696 800 702 560 722 420 706 160 716 0 694Z" fill="#cfe3ec"/>
<text x="905" y="722" font-family="StationSong,serif" font-weight="700" font-size="25" fill="#7ba0b3">維多利亞港</text><text x="1043" y="721" font-family="StationSans,sans-serif" font-weight="600" font-size="22" fill="#7ba0b3">Victoria Harbour</text>
<text x="905" y="470" font-family="StationSong,serif" font-weight="700" font-size="34" fill="#c3c8cd">九龍</text><text x="987" y="469" font-family="StationSans,sans-serif" font-weight="600" font-size="28" fill="#c3c8cd">Kowloon</text>
<rect width="${MAP_W}" height="104" fill="#16202e"/>
<text x="48" y="66" font-family="StationSong,serif" font-weight="700" font-size="46" fill="#fff">路綫圖</text>
<text x="206" y="64" font-family="StationSans,sans-serif" font-weight="600" font-size="37" fill="#fff">System map</text>
<text x="${MAP_W - 48}" y="64" text-anchor="end" font-family="StationSans,sans-serif" font-weight="400" font-size="29" fill="#cbd5e1">Pick a stop</text>
${lines}${trains}
${badge('tsuenwan', 860, 160)}${badge('island', 1560, 895)}
${passed}${stops}${work}</svg>`
}
