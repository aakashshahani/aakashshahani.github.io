// GitHub Pages has no rewrites. Give every project page a real file (a copy of the built
// index.html) so /work/<id> answers 200 directly (Pages serves work/<id>.html for that
// path), and keep 404.html as the app for anything else.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'

const content = readFileSync('src/data/content.ts', 'utf8')
const start = content.indexOf('export const projects')
const end = content.indexOf('\n]\n', start)
const ids = [...new Set([...content.slice(start, end).matchAll(/^\s{4}id: '([^']+)'/gm)].map((m) => m[1]))]
mkdirSync('dist/work', { recursive: true })
for (const id of ids) copyFileSync('dist/index.html', `dist/work/${id}.html`)
copyFileSync('dist/index.html', 'dist/404.html')
console.log(`project pages: ${ids.join(', ')}`)
