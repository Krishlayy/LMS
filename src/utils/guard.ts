import { api } from './api';

export type ActivityKind = 'away' | 'copy' | 'screenshot';

// While a test runs, the test player takes over reporting (violations count against the attempt).
let sink: ((kind: ActivityKind) => void) | null = null;
export const setGuardSink = (fn: ((kind: ActivityKind) => void) | null) => { sink = fn; };
export const testIsRunning = () => sink !== null;

const editable = (t: EventTarget | null) =>
  t instanceof HTMLElement && !!t.closest('input, textarea, [contenteditable="true"]');

/**
 * Best-effort deterrent: blocks copy/cut/select-all/save/print/view-source and the context menu
 * outside text fields, and reports PrintScreen / Win+Shift+S. A browser cannot truly prevent
 * screenshots, so attempts are reported instead of relied on.
 */
export function installContentGuard(report: (kind: ActivityKind) => void): () => void {
  const onAttempt = (kind: ActivityKind) => (sink ?? report)(kind);
  const block = (e: Event) => {
    if (editable(e.target)) return;
    e.preventDefault();
    if (e.type === 'copy' || e.type === 'cut') onAttempt('copy');
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (e.metaKey && e.shiftKey && k === 's') return onAttempt('screenshot');
    if (!(e.ctrlKey || e.metaKey) || editable(e.target) || !['c', 'x', 'a', 's', 'p', 'u'].includes(k)) return;
    e.preventDefault();
    if (k === 'c' || k === 'x') onAttempt('copy');
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key !== 'PrintScreen') return;
    // Replace the captured image on the clipboard.
    navigator.clipboard?.writeText('').catch(() => {});
    onAttempt('screenshot');
  };
  const events = ['copy', 'cut', 'contextmenu', 'dragstart'] as const;
  events.forEach(n => document.addEventListener(n, block));
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  return () => {
    events.forEach(n => document.removeEventListener(n, block));
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keyup', onKeyUp);
  };
}

/** Fire-and-forget reading-time event; reviewers see these in /admin. */
export function logActivity(e: { kind: ActivityKind; secs: number; where: string }) {
  api('/api/track', { body: e }).catch(() => {});
}