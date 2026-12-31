'use client';
// A ⋮ button that opens a small menu (same look as the Academy lesson menu).
//   <MoreMenu label="More for Bangi" items={[{ label: 'Rename', icon: 'edit', onClick }, { label: 'Remove', icon: 'trash', red: true, disabled, hint }]} />
// Closes on a click outside, Escape, scrolling or resizing. The menu is placed against the screen (fixed),
// drawn onto <body> (a portal) so no card or sideways-scrolling table can trap or cut it off; it opens upwards when there is no room below.
// A disabled item can carry a `hint` shown under it.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const ICON = {
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
};

export default function MoreMenu({ label, items, id }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const ref = useRef(null);
  const pop = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!(ref.current && ref.current.contains(e.target)) && !(pop.current && pop.current.contains(e.target))) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    const shut = () => setOpen(false);
    document.addEventListener('click', close);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', shut, true);
    window.addEventListener('resize', shut);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', esc); window.removeEventListener('scroll', shut, true); window.removeEventListener('resize', shut); };
  }, [open]);
  return (
    <div className="kmenu" ref={ref} data-more={id}>
      <button type="button" className="btn sm ghost kbtn" aria-haspopup="menu" aria-expanded={open} aria-label={label} title="More" onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const up = window.innerHeight - r.bottom < 40 + items.length * 52;
        setPos({ right: Math.max(8, window.innerWidth - r.right), ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
        setOpen((o) => !o);
      }}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
      </button>
      {open && createPortal(<div className="kpop kfixed" role="menu" ref={pop} data-for={id} style={pos || undefined}>
        {items.map((it) => (
          <button key={it.label} type="button" role="menuitem" className={it.red ? 'red' : undefined} disabled={it.disabled} data-act={it.act}
            onClick={() => { setOpen(false); it.onClick(); }}>
            {it.icon && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{ICON[it.icon]}</svg>}
            <span>{it.label}{it.disabled && it.hint && <small className="khint">{it.hint}</small>}</span>
          </button>
        ))}
      </div>, document.body)}
    </div>
  );
}
