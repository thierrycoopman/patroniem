import { createRoot } from 'react-dom/client'
import { TreeDeciduous } from 'lucide-react'
import '@fontsource-variable/source-serif-4/index.css'
import '@fontsource-variable/dm-sans/index.css'
import './styles.css'
import Workshop from './workshop/Workshop'
import { workshop } from './workshop/nl.ts'
createRoot(document.getElementById('root')!).render(
  <div className="shell">
    <header className="mast">
      <div className="wrap">
        <strong className="wordmark">
          <TreeDeciduous /> Patroniem
        </strong>
        <span>{workshop.offlineTagline}</span>
      </div>
    </header>
    <main className="wrap">
      <Workshop />
    </main>
  </div>,
)
