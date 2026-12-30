import type { ReactNode } from 'react'

/** A link that opens beside the page. */
const Away = ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
  <a href={href} target="_blank" rel="noreferrer" className={className}>{children}</a>
)

export default Away
