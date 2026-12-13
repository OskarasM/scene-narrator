import type { ReactNode } from 'react'

/** Detail for the reader who wants it, out of the way of the one who does not. */
export function Fold({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="fold">
      <summary>{summary}</summary>
      <div className="fold-body">{children}</div>
    </details>
  )
}
