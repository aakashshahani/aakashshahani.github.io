import { Link } from 'react-router-dom'
import { useSeo } from '../lib/useSeo'

export default function NotFound() {
  useSeo('Not found', 'That page doesn’t exist. Head back home.')
  return (
    <main
      className="flex min-h-screen bg-page flex-col items-center justify-center px-6 text-center"
    >
      <p className="font-display text-8xl font-semibold tracking-tight sm:text-9xl">
        4<span className="text-accent">0</span>4
      </p>
      <h1 className="mt-6 font-display text-2xl font-semibold">Nothing here.</h1>
      <p className="mt-2 max-w-sm text-dim">
        This page doesn’t exist, or it did and the redesign moved it.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
      >
        Back home
      </Link>
    </main>
  )
}
