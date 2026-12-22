// Release one of the static sites in sites.json to Vercel, from a computer that has its repo.
//
//   node ops/release.mjs tickforge              check, build, deploy, then check the live site
//   node ops/release.mjs tickforge --dry-run    everything except the deploy
//   node ops/release.mjs highwater --list-data  rewrite the list of its large data files
//   --root DIR   where the repos are (default: next to this one)
//   --data DIR   where a site's large data files are, if not in its repo folder
//
// It refuses to ship anything that isn't pushed and green in CI, and writes version.json so
// check.mjs can tell when a live site has fallen behind its repo.
import { execFileSync, execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const sites = JSON.parse(readFileSync(join(here, 'sites.json'), 'utf8'))
const site = sites.find((s) => s.id === args[0])
if (!site) fail(`usage: node ops/release.mjs <${sites.map((s) => s.id).join('|')}> [--dry-run]`)
const repo = resolve(option('--root') ?? join(here, '..', '..'), site.dir)
const dataDir = site.data && (option('--data') ?? join(repo, site.data.from))

function fail(message) {
  console.error(`stopped: ${message}`)
  process.exit(1)
}
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim()
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const filesIn = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name).slice(dir.length + 1).replaceAll('\\', '/'))

if (args.includes('--list-data')) {
  // everything git ignores there
  const tracked = new Set(git('ls-files', '-co', '--exclude-standard', site.data.from).split('\n').map((f) => f.slice(site.data.from.length + 1)))
  const list = Object.fromEntries(
    filesIn(dataDir).filter((f) => !tracked.has(f)).sort().map((f) => [f, sha256(readFileSync(join(dataDir, f)))]),
  )
  writeFileSync(join(repo, site.data.list), `${JSON.stringify(list, null, 1)}\n`)
  console.log(`${Object.keys(list).length} files listed in ${site.data.list}`)
  process.exit(0)
}

// 1. Only what is pushed and passed CI.
git('fetch', '-q', 'origin')
if (git('status', '--porcelain', '--', ...site.watch, ...(site.data ? [site.data.list] : []))) fail('the site has uncommitted changes')
const commit = git('rev-parse', 'HEAD')
if (commit !== git('rev-parse', `origin/${site.branch}`)) fail(`HEAD is not origin/${site.branch}`)
const runs = JSON.parse(execFileSync('gh', ['api', `repos/aakashshahani/${site.repo}/commits/${commit}/check-runs`], { encoding: 'utf8' }))
const bad = runs.check_runs.filter((r) => !['success', 'skipped', 'neutral'].includes(r.conclusion))
if (!runs.total_count || bad.length) fail(`CI is not green: ${bad.map((r) => `${r.name} ${r.conclusion ?? r.status}`).join(', ') || 'no runs'}`)
console.log(`${site.id} ${commit.slice(0, 7)}: pushed, ${runs.total_count} CI checks passed`)

// 2. Build into a clean folder.
if (site.build) {
  const cwd = join(repo, site.in)
  const bash = 'C:/Program Files/Git/bin/bash.exe' // npm scripts here use cp and mkdir -p
  const env = { ...process.env, ...(process.platform === 'win32' && existsSync(bash) ? { npm_config_script_shell: bash } : {}) }
  if (existsSync(join(cwd, 'package-lock.json')) && !existsSync(join(cwd, 'node_modules'))) execSync('npm ci --ignore-scripts', { cwd, env, stdio: 'inherit' })
  execSync(site.build, { cwd, env, stdio: ['ignore', 'ignore', 'inherit'] })
}
const work = mkdtempSync(join(tmpdir(), `release-${site.id}-`))
process.on('exit', () => rmSync(work, { recursive: true, force: true }))
const out = join(repo, site.out)
const skip = new Set(['.vercel', ...(site.skip ?? [])])
for (const f of readdirSync(out)) if (!skip.has(f)) cpSync(join(out, f), join(work, f), { recursive: true })

// 3. Large files that aren't in git: each must match the list that is. Missing ones come from the live site.
const data = site.data ? JSON.parse(readFileSync(join(repo, site.data.list), 'utf8')) : {}
let fetched = 0
for (const [f, want] of Object.entries(data)) {
  const local = join(dataDir, f)
  let bytes = existsSync(local) ? readFileSync(local) : null
  if (!bytes || sha256(bytes) !== want) {
    const r = await fetch(`${site.url}/${f}`)
    bytes = r.ok ? Buffer.from(await r.arrayBuffer()) : null
    if (!bytes || sha256(bytes) !== want) fail(`${f} is missing or changed, here and on the live site`)
    fetched++
  }
  mkdirSync(dirname(join(work, f)), { recursive: true })
  writeFileSync(join(work, f), bytes)
}
for (const f of site.must) if (!existsSync(join(work, f)) || !statSync(join(work, f)).size) fail(`the build has no ${f}`)
writeFileSync(join(work, 'version.json'), JSON.stringify({ commit }))
const shipped = filesIn(work)
const mb = shipped.reduce((n, f) => n + statSync(join(work, f)).size, 0) / 1e6
console.log(`built: ${shipped.length} files, ${mb.toFixed(0)} MB${site.data ? `, ${Object.keys(data).length} data files match (${fetched} fetched)` : ''}`)
if (args.includes('--dry-run')) process.exit(0)

// 4. Deploy, then ask the live site.
const vercel = (command) => execSync(`npx --yes vercel ${command}`, { cwd: work, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
vercel(`link --yes --project ${site.project}`)
for (const f of ['.env.local', '.gitignore']) rmSync(join(work, f), { force: true })
vercel('deploy --prod --yes')
const problems = []
for (let attempt = 0; attempt < 10; attempt++) {
  const live = await fetch(`${site.url}/version.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
  if (live?.commit === commit) break
  if (attempt === 9) problems.push('the live site does not report this commit')
  await new Promise((r) => setTimeout(r, 3000))
}
for (const f of site.must) {
  const r = await fetch(`${site.url}/${f}`, { cache: 'no-store' })
  if (!r.ok || sha256(Buffer.from(await r.arrayBuffer())) !== sha256(readFileSync(join(work, f)))) problems.push(`${f} differs (${r.status})`)
  for (const h of site.headers) if (!r.headers.has(h)) problems.push(`${f} has no ${h} header`)
}
if (problems.length) {
  console.error(problems.join('\n'))
  fail(`deployed, but the live site is wrong. To undo: npx vercel rollback, in a folder linked to ${site.project}`)
}
console.log(`live: ${site.url} serves ${commit.slice(0, 7)}`)
