import { Component, type ReactNode } from 'react'
import { visitor } from '../locales/nl/visitor'

type BoundaryProps = {
  children: ReactNode
  fallback?: ReactNode
  resetKey?: string | number
}

type BoundaryState = { failed: boolean; resetKey?: string | number }

export class ErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, resetKey: this.props.resetKey }

  static getDerivedStateFromProps({ resetKey }: BoundaryProps, state: BoundaryState) {
    return resetKey === state.resetKey ? null : { failed: false, resetKey }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return this.props.fallback ?? <p role="alert">{visitor.unexpectedError}</p>
    return this.props.children
  }
}
