'use client';
// A pop-up window.
//   <Modal open={open} onClose={() => setOpen(false)} size="wide">…</Modal>
// size: undefined (normal), "wide" or "xwide".
// Closing:
//   - the ✕/Cancel buttons (anything with data-close) always close it (onClose);
//   - a click outside or Escape is easy to do by mistake, so:
//       * if onDismiss is given, that runs instead (the challenge builder saves a draft there);
//       * else if something was typed or picked in the pop-up, it stays open and shows a short
//         hint, so a stray click never throws away a half-filled form;
//       * else it closes.
// It is drawn straight onto <body> (a portal), not inside the card that opens it. Cards keep a
// transform from the page slide-in animation, and anything fixed inside a transformed box gets
// trapped in that box: the pop-up was clipped to the card and the cards below painted over it.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function Modal({ open, onClose, onDismiss, size, children, label }) {
  const box = useRef(null);
  const [ready, setReady] = useState(false);
  const [nudge, setNudge] = useState(false);
  const dirty = useRef(false);
  const timer = useRef(null);
  // Keep the latest handlers without re-running the effect below. (The parent makes a new
  // onClose on every keystroke; re-running the effect moved the cursor back to the first field.)
  const fns = useRef({ onClose, onDismiss });
  fns.current = { onClose, onDismiss };

  useEffect(() => setReady(true), []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const dismiss = () => {
    const { onClose: close, onDismiss: dis } = fns.current;
    if (dis) { dis(); return; }
    if (dirty.current) {
      setNudge(false);
      requestAnimationFrame(() => setNudge(true));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setNudge(false), 2600);
      return;
    }
    close?.();
  };
  const dismissRef = useRef(dismiss);
  dismissRef.current = dismiss;

  useEffect(() => {
    if (!open || !ready) return undefined;
    dirty.current = false;
    setNudge(false);
    const onKey = (e) => { if (e.key === 'Escape') dismissRef.current(); };
    document.addEventListener('keydown', onKey);
    // Put the cursor on the first button or field, like the old app did. Only when it opens.
    box.current?.querySelector('button,input,select,textarea')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, ready]);

  if (!ready) return null;
  const cls = 'modal' + (size === 'wide' || size === 'xwide' ? ' wide' : '') + (size === 'xwide' ? ' xwide' : '') + (nudge ? ' mshake' : '');
  const mark = (e) => { if (e.target.matches('input,select,textarea')) dirty.current = true; };
  return createPortal(
    <div
      className={'scrim' + (open ? ' open' : '')}
      onClick={(e) => {
        if (e.target.closest('[data-close]')) fns.current.onClose?.();
        else if (e.target === e.currentTarget) dismissRef.current();
      }}
    >
      <div className={cls} ref={box} role="dialog" aria-modal="true" aria-label={label} onInput={mark} onChange={mark}>
        {open ? children : null}
      </div>
      {open && nudge && <div className="modalhint" role="status">Your changes are still here. Use Cancel to close without saving.</div>}
    </div>,
    document.body,
  );
}
