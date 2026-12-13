import { SiteFooter, SiteHeader } from './chrome'
import { LiveProvider } from './live'
import { Author } from './ui/Cta'
import { Stage } from './sections/Stage'
import { Silence } from './sections/Silence'
import { Cost } from './sections/Cost'
import { Nvda } from './sections/Nvda'
import { Use } from './sections/Use'
import { Limits } from './sections/Limits'
import { BRAND, NAV, REPO_URL, SIBLING_SITES } from './site'

/**
 * The page, in the order somebody meets it.
 *
 * Try it, see what it replaces, then the proof: speed, a real screen reader,
 * the code, and what it cannot do. Each section opens with the takeaway in
 * plain words and folds the working away. Everything after the scene reads
 * perfectly well with no WebGL context at all.
 */
export default function App() {
  return (
    <LiveProvider>
      <SiteHeader name={BRAND} nav={NAV} sourceUrl={REPO_URL} />

      <main id="main">
        <Stage />
        <Silence />
        <Cost />
        <Nvda />
        <Use />
        <Limits />
        <Author />
      </main>

      <SiteFooter
        name={BRAND}
        blurb="Plain sentences for moving 3D scenes. MIT licensed."
        links={SIBLING_SITES}
      />
    </LiveProvider>
  )
}
