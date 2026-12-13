import { workshop } from '../locales/nl/workshop.ts'
import { ErrorBoundary } from '../ui/ErrorBoundary.tsx'
import { Workbench } from './ui/Workbench.tsx'
import './workshop.css'

export default function Workshop() {
  return (
    <ErrorBoundary fallback={<p role="alert">{workshop.loadError}</p>}>
      <Workbench />
    </ErrorBoundary>
  )
}
