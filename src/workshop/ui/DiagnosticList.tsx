import { formatWorkshopDiagnostic, workshop } from '../../locales/nl/workshop.ts'
import type { Diagnostic } from '../codec.ts'

type Entry = Diagnostic & { line: number; blocking?: boolean }

export function DiagnosticList({ entries, open = false }: { entries: readonly Entry[]; open?: boolean }) {
  if (!entries.length) return null
  return (
    <details open={open || undefined}>
      <summary>{workshop.diagnostics.title}</summary>
      <ol>
        {entries.map((issue, index) => (
          <li key={issue.code + ':' + issue.line + ':' + index}>
            {issue.blocking && <b>{workshop.diagnostics.blocking} · </b>}
            {workshop.diagnostics.line(issue.line)}
            {formatWorkshopDiagnostic(issue)}
          </li>
        ))}
      </ol>
    </details>
  )
}
