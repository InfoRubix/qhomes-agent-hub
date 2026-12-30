'use client';
/* eslint-disable @next/next/no-img-element */
// Shows a private file (challenge proof, selfie) in a pop-up.
import Modal from './Modal';
import { useFile } from '@/lib/files';

export default function FileView({ id, title, onClose }) {
  const f = useFile(id);
  const d = f && f.d;
  const isImg = d && /^data:image\//.test(d);
  return (
    <Modal open={!!id} onClose={onClose} size="wide" label={title || 'File'}>
      <h3>{title || 'File'}</h3>
      {!f ? <p className="muted small">Loading…</p>
        : !d ? <p className="muted small">This file could not be found.</p>
          : isImg ? <img id="fvImg" src={d} alt={title || 'Uploaded file'} style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 12, display: 'block', margin: '0 auto' }} />
            : <p><a className="btn" href={d} download={f.n || 'file'}>Download {f.n || 'file'}</a></p>}
      <div className="row"><button type="button" className="btn primary" data-close>Close</button></div>
    </Modal>
  );
}
