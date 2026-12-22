// Are the live sites up, whole, and as new as their repos?   node ops/check.mjs
//
// Runs every day in .github/workflows/sites.yml; a failed run emails the repo's owner. Reading
// ScholarLens' database once a day also keeps Supabase from pausing it (it pauses after a week
// without activity).
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { projects } from '../src/data/content.ts'

const BEHIND_DAYS = 2 // time to release a change before this complains
const sites = JSON.parse(readFileSync(new URL('sites.json', import.meta.url), 'utf8'))
const token = process.env.GITHUB_TOKEN
const problems = []

async function get(url, init = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(90_000), ...init })
      if (r.status < 500 || attempt === 2) return r
    } catch (e) {
      if (attempt === 2) return { ok: false, status: e.name, headers: new Headers(), json: async () => null, text: async () => '' }
    }
    await new Promise((r) => setTimeout(r, 5000))
  }
}
const github = async (path) => {
  const r = await get(`https://api.github.com/repos/aakashshahani/${path}`, token ? { headers: { authorization: `Bearer ${token}` } } : {})
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${path}`)
  return r.json()
}
/** Is it valid JavaScript, as a module or as a plain script? */
function parses(code) {
  const dir = mkdtempSync(join(tmpdir(), 'check-'))
  try {
    return ['mjs', 'cjs'].some((kind) => {
      const file = join(dir, `script.${kind}`)
      writeFileSync(file, code)
      return spawnSync(process.execPath, ['--check', file]).status === 0
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
const report = (name, issues, note) => {
  console.log(`${issues.length ? 'FAIL' : 'ok  '} ${name.padEnd(12)} ${issues.join('; ') || note}`)
  problems.push(...issues.map((i) => `${name}: ${i}`))
}

/** Changes to the watched paths that are on the branch but not in the running commit. */
async function behind(repo, branch, commit, watch) {
  const d = await github(`${repo}/compare/${commit}...${branch}`)
  const files = d.files.filter((f) => watch.some((w) => f.filename.startsWith(w)))
  if (!files.length) return null
  const days = (Date.now() - Date.parse(d.commits.at(-1).commit.committer.date)) / 86_400_000
  return days > BEHIND_DAYS ? `runs ${commit.slice(0, 7)}, and ${files.length} newer files are not live` : null
}

for (const s of sites) {
  const issues = []
  let version
  try {
    for (const f of s.must) {
      const r = await get(`${s.url}/${f}`)
      if (!r.ok) issues.push(`${f} answered ${r.status}`)
      else {
        const body = Buffer.from(await r.arrayBuffer())
        if (!body.length) issues.push(`${f} is empty`)
        // a page can answer 200 with a script that can't run: TradePulse's did for two weeks
        if (f.endsWith('.js') && !parses(body)) issues.push(`${f} has a syntax error`)
      }
      for (const h of s.headers) if (r.ok && !r.headers.has(h)) issues.push(`${f} has no ${h}`)
    }
    if (s.data) {
      const r = await get(`https://raw.githubusercontent.com/aakashshahani/${s.repo}/${s.branch}/${s.data.list}`)
      const list = r.ok ? Object.keys(await r.json()) : []
      if (!list.length) issues.push('its data list could not be read')
      const missing = []
      for (const f of list) if (!(await get(`${s.url}/${f}`, { method: 'HEAD' })).ok) missing.push(f)
      if (missing.length) issues.push(`${missing.length} data files missing, first ${missing[0]}`)
    }
    version = (await (await get(`${s.url}/version.json`)).json().catch(() => null))?.commit
    if (!version) issues.push('no version.json: not released with ops/release.mjs')
    else {
      const old = await behind(s.repo, s.branch, version, s.watch)
      if (old) issues.push(old)
    }
  } catch (e) {
    issues.push(e.message)
  }
  report(s.id, issues, `${version?.slice(0, 7)} ${s.url}`)
}

// ScholarLens deploys itself on push, so here it only has to work and be the right version.
{
  const issues = []
  const r = await get('https://scholarlens-dbih.onrender.com/api/ready')
  const body = r.ok ? await r.json() : {}
  if (!body.database) issues.push(`the API is not ready (${r.status})`)
  else {
    try {
      const old = await behind('ScholarLens', 'main', body.version, ['api.py', 'agents/', 'db/', 'routes/', 'utils/', 'config/', 'requirements.txt'])
      if (old) issues.push(old)
    } catch (e) {
      issues.push(e.message)
    }
  }
  if (!(await get('https://scholarlens-research.vercel.app')).ok) issues.push('the site is down')
  report('scholarlens', issues, body.version)
}

// Every link the portfolio sends people to.
{
  const content = readFileSync(new URL('../src/data/content.ts', import.meta.url), 'utf8')
  const links = [...new Set([...content.matchAll(/(?:demo|repo|href): '(https:[^']+)'/g)].map((m) => m[1]))]
  const issues = []
  for (const url of links) {
    if (url.includes('linkedin.com')) continue // refuses automated visits
    const r = await get(url)
    if (!r.ok) issues.push(`${url} answered ${r.status}`)
  }
  report('links', issues, `${links.length} checked`)
}

// A test count shown here must be the one the project's own README states, if it states one.
{
  const issues = []
  let checked = 0
  for (const p of projects) {
    const shown = p.highlights.join(' ').match(/(\d+) tests\b/)?.[1]
    if (!shown) continue
    const r = await get(`https://raw.githubusercontent.com/${new URL(p.repo).pathname.slice(1)}/HEAD/README.md`)
    if (!r.ok) {
      issues.push(`${p.id}'s README answered ${r.status}`)
      continue
    }
    const stated = [...(await r.text()).matchAll(/(\d+) tests\b/g)].map((m) => m[1])
    if (!stated.length) continue
    checked++
    if (!stated.includes(shown)) issues.push(`${p.id} shows ${shown} tests, its README says ${[...new Set(stated)].join(', ')}`)
  }
  report('test counts', issues, `${checked} match their README`)
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s)`)
  process.exit(1)
}
