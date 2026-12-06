import { useState, useEffect, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate, useLocation } from 'react-router-dom'
import { profile, projects, resumes } from '../data/content'

type Command = {
  id: string
  label: string
  hint?: string
  glyph: string
  run: () => void
}

/** ⌘K / Ctrl-K command palette — a power-user shortcut available everywhere. */
export default function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const lastFocused = useRef<HTMLElement | null>(null)
  const navigate = useNavigate()
  const location = useLocation()

  const commands = useMemo<Command[]>(() => {
    // Jump to a section on the home page. Navigating to "/#section" lets the
    // app's route effect do the scroll once Home is mounted (a fixed timeout
    // raced it from a case page); only an unchanged URL needs a direct scroll.
    const go = (hash: string) => () => {
      if (location.pathname === '/' && location.hash === hash) {
        document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
      } else {
        navigate({ pathname: '/', hash })
      }
    }
    // External links: never hand the new tab a handle back to this one.
    const openTab = (url: string) => () => window.open(url, '_blank', 'noopener,noreferrer')
    const nav: Command[] = [
      { id: 'top', label: 'Home', glyph: '⌂', run: go('#top') },
      { id: 'work', label: 'The nine projects, running', glyph: '▤', run: go('#work') },
      { id: 'breaking', label: 'I break my own work', glyph: '✕', run: go('#breaking') },
      { id: 'experience', label: 'Experience and publication', glyph: '≡', run: go('#experience') },
      { id: 'journey', label: 'Journey', glyph: '◐', run: go('#journey') },
      { id: 'contact', label: 'Contact', glyph: '✉', run: go('#contact') },
    ]
    const links: Command[] = [
      { id: 'github', label: 'Open GitHub', glyph: '↗', run: openTab(profile.github) },
      { id: 'linkedin', label: 'Open LinkedIn', glyph: '↗', run: openTab(profile.linkedin) },
      { id: 'email', label: 'Copy email', hint: profile.email, glyph: '✉', run: () => navigator.clipboard?.writeText(profile.email) },
    ]
    const theme: Command[] = [
      {
        id: 'theme',
        label: 'Switch light / dark',
        glyph: '◑',
        run: () => window.dispatchEvent(new Event('toggle-theme')),
      },
    ]
    const secrets: Command[] = [
      { id: 'hire', label: 'sudo hire-me', hint: 'best decision you’ll make today', glyph: '✦', run: () => window.open(`mailto:${profile.email}?subject=Let’s talk`) },
      { id: 'whoami', label: 'whoami', hint: profile.tagline, glyph: '✦', run: go('#about') },
    ]
    const res: Command[] = resumes.map((r) => ({
      id: `resume-${r.id}`,
      label: 'Download resume',
      glyph: '⤓',
      run: openTab(r.file),
    }))
    const proj: Command[] = projects.map((p) => ({
      id: `proj-${p.id}`,
      label: p.name,
      hint: p.tagline,
      glyph: '◇',
      run: () => navigate(`/work/${p.id}`),
    }))
    const live: Command[] = projects
      .filter((p) => p.demo)
      .map((p) => ({
        id: `live-${p.id}`,
        label: `Open ${p.name} live`,
        hint: p.demo!.replace('https://', ''),
        glyph: '●',
        run: openTab(p.demo!),
      }))
    return [...nav, ...links, ...res, ...proj, ...live, ...theme, ...secrets]
  }, [navigate, location.pathname, location.hash])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.hint?.toLowerCase().includes(q),
    )
  }, [query, commands])

  const [active, setActive] = useState(0)
  useEffect(() => setActive(0), [query, open])

  // Keep the keyboard-highlighted command visible inside the scrolling list.
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      } else if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    const onOpen = () => setOpen(true)
    document.addEventListener('keydown', onKey)
    window.addEventListener('open-palette', onOpen)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('open-palette', onOpen)
    }
  }, [])

  useEffect(() => {
    if (open) {
      lastFocused.current = document.activeElement as HTMLElement
      setTimeout(() => inputRef.current?.focus(), 40)
    } else {
      setQuery('')
      lastFocused.current?.focus?.()
    }
  }, [open])

  // Keep Tab focus inside the open palette (accessibility).
  const onPanelKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return
    const nodes = panelRef.current?.querySelectorAll<HTMLElement>(
      'input, button, a[href], [tabindex]:not([tabindex="-1"])',
    )
    if (!nodes || nodes.length === 0) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const runAt = (i: number) => {
    const cmd = filtered[i]
    if (!cmd) return
    cmd.run()
    setOpen(false)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 px-4 pt-[15vh] backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={onPanelKeyDown}
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <span className="text-muted">⌘</span>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setActive((a) => Math.min(a + 1, filtered.length - 1))
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setActive((a) => Math.max(a - 1, 0))
                  } else if (e.key === 'Enter') {
                    e.preventDefault()
                    runAt(active)
                  }
                }}
                placeholder="Jump to a section, project, or link…"
                className="w-full bg-transparent py-4 text-fg outline-none placeholder:text-muted focus-visible:outline-none"
              />
            </div>
            <ul ref={listRef} className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 && (
                <li className="px-3 py-6 text-center text-sm text-muted">
                  No matches.
                </li>
              )}
              {filtered.map((c, i) => (
                <li key={c.id}>
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={() => runAt(i)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      i === active ? 'bg-text/[0.06]' : ''
                    }`}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
                      {c.glyph}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-fg">
                        {c.label}
                      </span>
                      {c.hint && (
                        <span className="block truncate text-xs text-muted">
                          {c.hint}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
