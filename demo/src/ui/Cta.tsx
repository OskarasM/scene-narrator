import { ArrowIcon } from '../chrome'
import { AUTHOR, SOURCE } from '../site'

/**
 * The closing band: who made this and where to reach them. It is the page's one
 * full-bleed accent moment, spent on the one thing a reader deciding whether to
 * get in touch is looking for.
 */
export function Author() {
  return (
    <section className="cta" id="author" aria-labelledby="author-title">
      <div className="cta-shell">
        <h2 id="author-title">Built by {AUTHOR.name}</h2>
        <p>
          I designed and built scene-narrator and this site. I measured the problem before writing
          the library, tested the result with a real screen reader, and published what it cannot
          do.
        </p>
        <ul>
          <li>3D on the web with Three.js, React and TypeScript</li>
          <li>Accessibility checks on every change, plus a real screen reader</li>
          <li>Benchmarks anyone can rerun from the repository</li>
          <li>A published npm package, with its site tested in three browser engines</li>
        </ul>
        <div className="cta-links">
          <a className="button" href={AUTHOR.linkedin}>
            LinkedIn <ArrowIcon />
          </a>
          <a className="button" href={AUTHOR.github}>
            GitHub <ArrowIcon />
          </a>
          <a className="button" href={SOURCE('GUIDE.md')}>
            Read the full guide <ArrowIcon />
          </a>
        </div>
      </div>
    </section>
  )
}
