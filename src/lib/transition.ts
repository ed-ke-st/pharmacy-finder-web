import { flushSync } from 'react-dom'

/** Runs a state update, animating the layout change where the browser and the person allow it. */
export function withTransition(update: () => void) {
  const isCalm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || isCalm) {
    update()
    return
  }
  document.startViewTransition(() => flushSync(update))
}
