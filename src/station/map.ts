import { LINES, STATIONS, type LineId } from './data'

/** The network map, as SVG text: the page shows it live, and the lit sign on the hall's end wall
 * uses a picture of the same drawing. */

export const MAP_W = 1780
export const MAP_H = 1000

const AT: Record<string, [number, number, 'n' | 's' | 'e' | 'w']> = {
  tickforge: [205, 330, 's'],
  tradepulse: [520, 330, 'n'],
  urbanflow: [520, 560, 'w'],
  fraudguard: [690, 730, 's'],
  newsrec: [960, 730, 's'],
  proteinbind: [1230, 730, 's'],
  scholarlens: [1430, 530, 'e'],
  jobhunt: [1130, 490, 's'],
  pokersim: [900, 260, 'n'],
  splatforge: [1200, 260, 'n'],
  highwater: [1500, 260, 'n'],
  hongkong: [400, 900, 's'],
  hyderabad: [890, 900, 's'],
  tampa: [1380, 900, 's'],
}

const PATHS: Record<LineId, string> = {
  trading: 'M150 330H520',
  data: 'M520 330V545Q520 560 531 571L679 719Q690 730 705 730',
  ml: 'M690 730H1215Q1230 730 1241 719L1430 530',
  agents: 'M1430 530L1400 500Q1390 490 1375 490H1145Q1130 490 1119 479L900 260',
  sim: 'M900 260H1560',
  airport: 'M340 900H1440',
}


const esc = (s: string) => s.replace(/&/g, '&amp;')

export function mapSvg({ here, live = false, visited = new Set<string>(), fonts = '' }: { here?: string; live?: boolean; visited?: Set<string>; fonts?: string }) {
  const lines = Object.values(LINES)
    .map((l) => `<path d="${PATHS[l.id]}" fill="none" stroke="${l.color}" stroke-width="${l.id === 'airport' ? 15 : 17}" stroke-linecap="round" stroke-linejoin="round"/>${l.id === 'airport' ? `<path d="${PATHS.airport}" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="16 14"/>` : ''}`)
    .join('')
  const trains = live
    ? Object.values(LINES)
        .map((l, i) => `<g class="mv"><rect x="-20" y="-6" width="40" height="12" rx="5" fill="#fff" stroke="${l.color}" stroke-width="3"/><animateMotion dur="${9 + i * 1.7}s" begin="${-i * 2.3}s" repeatCount="indefinite" rotate="auto" keyPoints="0;1;1;0;0" keyTimes="0;.46;.5;.96;1" calcMode="linear" path="${PATHS[l.id]}"/></g>`)
        .join('')
    : ''
  const stops = STATIONS.map((s) => {
    const [x, y, side] = AT[s.id]
    const c = LINES[s.line].color
    const inter = !!s.also
    const mark = inter
      ? `<circle cx="${x}" cy="${y}" r="21" fill="#fff" stroke="#1d2023" stroke-width="6"/><circle cx="${x}" cy="${y}" r="8.5" fill="${LINES[s.also!].color}"/>`
      : `<circle cx="${x}" cy="${y}" r="14.5" fill="#fff" stroke="${c}" stroke-width="7"/>`
    const dx = side === 'e' ? 38 : side === 'w' ? -38 : 0
    const anchor = side === 'e' ? 'start' : side === 'w' ? 'end' : 'middle'
    const zy = side === 'n' ? y - 68 : side === 's' ? y + 64 : y - 2
    const seen = visited.has(s.id) ? `<path d="M${x - 7} ${y}l5 5 9-10" fill="none" stroke="${inter ? '#fff' : c}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''
    const label = `<text x="${x + dx}" y="${zy}" text-anchor="${anchor}" font-family="StationSong,serif" font-weight="700" font-size="37" fill="#1d2023">${esc(s.zh)}</text><text x="${x + dx}" y="${zy + 33}" text-anchor="${anchor}" font-family="StationSans,sans-serif" font-weight="600" font-size="27" fill="#1d2023">${esc(s.en)}</text>`
    const attrs = live ? `class="stop" data-id="${s.id}" role="button" tabindex="0" aria-label="${esc(s.en)}, ${LINES[s.line].en}"` : ''
    const hit = side === 'e' ? [x - 40, y - 55, 260, 110] : side === 'w' ? [x - 230, y - 55, 270, 110] : side === 'n' ? [x - 105, y - 112, 210, 145] : [x - 105, y - 33, 210, 145]
    return `<g ${attrs}><rect x="${hit[0]}" y="${hit[1]}" width="${hit[2]}" height="${hit[3]}" rx="16" class="hit" fill="#fff" fill-opacity="0"/>${mark}${seen}${label}${s.id === here ? `<circle cx="${x}" cy="${y}" r="32" fill="none" stroke="#1d2023" stroke-width="4" class="pulse"/>` : ''}</g>`
  }).join('')
  const badge = (id: LineId, x: number, y: number) => {
    const l = LINES[id]
    const w = Math.max(l.zh.length * 27, l.en.length * 11.4) + 34
    return `<g><rect x="${x}" y="${y}" width="${w}" height="66" rx="8" fill="${l.color}"/><text x="${x + 17}" y="${y + 32}" font-family="StationSong,serif" font-weight="700" font-size="26" fill="#fff">${l.zh}</text><text x="${x + 17}" y="${y + 54}" font-family="StationSans,sans-serif" font-weight="600" font-size="18.5" fill="#fff">${l.en}</text></g>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_W} ${MAP_H}" width="${MAP_W}" height="${MAP_H}" ${live ? 'role="group" aria-label="Map of projects. Each station is a project."' : ''}>${fonts ? `<style>${fonts}</style>` : ''}
<rect width="${MAP_W}" height="${MAP_H}" fill="#fbfbf8"/>
<path d="M0 812C250 776 420 836 700 818S1180 772 1420 806S1700 800 ${MAP_W} 780V872C1600 850 1440 872 1240 862S760 880 520 868S160 850 0 874Z" fill="#cfe3ec"/>
<rect width="${MAP_W}" height="104" fill="#16202e"/>
<text x="48" y="66" font-family="StationSong,serif" font-weight="700" font-size="46" fill="#fff">路綫圖</text>
<text x="206" y="64" font-family="StationSans,sans-serif" font-weight="600" font-size="37" fill="#fff">System map</text>
<text x="${MAP_W - 48}" y="64" text-anchor="end" font-family="StationSans,sans-serif" font-weight="400" font-size="29" fill="#cbd5e1">Every station is something I built. Pick one to ride there.</text>
${lines}${trains}
${badge('trading', 60, 208)}${badge('data', 565, 420)}${badge('ml', 850, 610)}${badge('agents', 1150, 380)}${badge('sim', 1545, 290)}${badge('airport', 60, 868)}
${stops}</svg>`
}
