// GitHub Pages has no rewrites. Give every project page a real file (a copy of the built
// index.html) so /work/<id> answers 200 directly (Pages serves work/<id>.html for that
// path), and keep 404.html as the app for anything else.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const content = readFileSync('src/data/content.ts', 'utf8')
const start = content.indexOf('export const projects')
const end = content.indexOf('\n]\n', start)
const ids = [...new Set([...content.slice(start, end).matchAll(/^\s{4}id: '([^']+)'/gm)].map((m) => m[1]))]
mkdirSync('dist/work', { recursive: true })
// the harbour picture is for the front page only
const page = readFileSync('dist/index.html', 'utf8').replace(/\s*<link rel="preload" as="image"[^>]*>/, '').replace(/\s*<!-- the harbour[\s\S]*?<\/script>/, '').replaceAll('a Hong Kong walkthrough', 'software and ML engineer')
for (const id of ids) writeFileSync(`dist/work/${id}.html`, page)
writeFileSync('dist/globe.html', page) // the earlier version of the site
copyFileSync('dist/index.html', 'dist/404.html')
console.log(`project pages: ${ids.join(', ')}`)
