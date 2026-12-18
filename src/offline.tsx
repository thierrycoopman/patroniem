import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { TreeDeciduous } from 'lucide-react'
import headingFont from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2?inline'
import textFont from '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?inline'
import './styles.css'
import { workshop } from './locales/nl/workshop'
import { ErrorBoundary } from './ui/ErrorBoundary'
import Workshop from './workshop/Workshop'
import { readSizePreference, readThemePreference } from './ui/preferences'

document.documentElement.dataset.theme = readThemePreference() || 'linde'
document.documentElement.dataset.textSize = readSizePreference()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="shell">
      <style>{`
        @font-face { font-family: 'Source Serif 4 Variable'; font-weight: 200 900; font-display: swap; src: url(${headingFont}) format('woff2'); }
        @font-face { font-family: 'DM Sans Variable'; font-weight: 100 1000; font-display: swap; src: url(${textFont}) format('woff2'); }
      `}</style>
      <header className="mast">
        <div className="wrap">
          <strong className="wordmark">
            <TreeDeciduous /> Patroniem
          </strong>
          <span>{workshop.offlineTitle}</span>
        </div>
      </header>
      <main className="wrap">
        <ErrorBoundary fallback={<p role="alert">{workshop.loadError}</p>}>
          <Workshop />
        </ErrorBoundary>
      </main>
    </div>
  </StrictMode>,
)
