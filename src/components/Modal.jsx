'use client';
// A pop-up window. Closes with the ✕/Cancel buttons (data-close), a click outside, or Escape.
//   <Modal open={open} onClose={() => setOpen(false)} size="wide">…</Modal>
// size: undefined (normal), "wide" or "xwide".
import { useEffect, useRef } from 'react';

export default function Modal({ open, onClose, size, children, label }) {
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    // Put the cursor on the first button or field, like the old app did.
    box.current?.querySelector('button,input,select,textarea')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const cls = 'modal' + (size === 'wide' || size === 'xwide' ? ' wide' : '') + (size === 'xwide' ? ' xwide' : '');
  return (
    <div
      className={'scrim' + (open ? ' open' : '')}
      onClick={(e) => { if (e.target === e.currentTarget || e.target.closest('[data-close]')) onClose?.(); }}
    >
      <div className={cls} ref={box} role="dialog" aria-modal="true" aria-label={label}>
        {open ? children : null}
      </div>
    </div>
  );
}
