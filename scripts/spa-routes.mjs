// GitHub Pages has no rewrites. Give every route of the app a real file (a copy of the
// built index.html) so /work/<id> and /classic answer 200, and keep 404.html for the rest.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'

const content = readFileSync('src/data/content.ts', 'utf8')
const start = content.indexOf('export const projects')
const ids = [...content.slice(start).matchAll(/^\s{4}id: '([^']+)'/gm)].map((m) => m[1])
const routes = ids.map((id) => `work/${id}`)
for (const r of routes) {
  mkdirSync(`dist/${r}`, { recursive: true })
  copyFileSync('dist/index.html', `dist/${r}/index.html`)
}
copyFileSync('dist/index.html', 'dist/404.html')
console.log(`routes: ${routes.join(', ')}`)
