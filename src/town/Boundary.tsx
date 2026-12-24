import { Component } from 'react';
import type { ReactNode } from 'react';

/** Catches a town that cannot download or crashes while starting, so the page behind it is never lost. */
export class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}
