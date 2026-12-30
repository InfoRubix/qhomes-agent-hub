'use client';
// Camera QR scanner in a pop-up. On a computer (or with the camera blocked) a photo of the QR works too.
// onText(text) returns an error message to show, or '' when the code was accepted.
import { useEffect, useRef, useState } from 'react';
import Modal from './Modal';

const SCAN_LIB = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
let libP = null;
const loadScanLib = () => libP || (libP = new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = SCAN_LIB; s.async = true; s.onload = ok;
  s.onerror = () => { libP = null; no(new Error('The QR reader did not load. Check the internet connection.')); };
  document.head.appendChild(s);
}));

async function decodeQR(src, w, h) {
  if ('BarcodeDetector' in window) {
    try { const r = await new window.BarcodeDetector({ formats: ['qr_code'] }).detect(src); if (r[0]) return r[0].rawValue; } catch { /* use jsQR */ }
  }
  await loadScanLib();
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(src, 0, 0, w, h);
  const r = window.jsQR(x.getImageData(0, 0, w, h).data, w, h);
  return r ? r.data : null;
}

export default function ScanModal({ open, title, hint, onText, onClose }) {
  const video = useRef(null);
  const [msg, setMsg] = useState({ t: hint, bad: false });
  const done = useRef(false);
  const handler = useRef(onText);
  handler.current = onText;

  useEffect(() => {
    if (!open) return undefined;
    done.current = false;
    setMsg({ t: hint, bad: false });
    let stream = null, timer = null, busy = false, live = true;
    const handle = async (txt) => {
      if (done.current || !txt) return;
      const err = await handler.current(txt);
      if (err) setMsg({ t: err, bad: true }); else done.current = true;
    };
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then((st) => {
        if (!live) { st.getTracks().forEach((t) => t.stop()); return; }
        stream = st;
        const v = video.current;
        if (v) { v.srcObject = st; v.play && v.play().catch(() => {}); }
        timer = setInterval(async () => {
          const vv = video.current;
          if (busy || done.current || !vv || !vv.videoWidth) return;
          busy = true;
          try { const w = Math.min(720, vv.videoWidth), h = Math.round(vv.videoHeight * w / vv.videoWidth); await handle(await decodeQR(vv, w, h)); } catch { /* keep trying */ }
          busy = false;
        }, 350);
      }).catch(() => setMsg({ t: 'The camera is blocked or not available. Allow camera access, or use a photo of the QR instead.', bad: true }));
    } else {
      setMsg({ t: 'This browser cannot open the camera. Use a photo of the QR instead.', bad: true });
    }
    return () => { live = false; clearInterval(timer); if (stream) stream.getTracks().forEach((t) => t.stop()); };
  }, [open, hint]);

  const fromPhoto = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setMsg({ t: 'Reading the photo…', bad: false });
    const img = new Image();
    img.onload = async () => {
      const k = Math.min(1, 1200 / Math.max(img.width, img.height));
      let t = null;
      try { t = await decodeQR(img, Math.round(img.width * k), Math.round(img.height * k)); } catch (er) { setMsg({ t: er.message, bad: true }); return; }
      URL.revokeObjectURL(img.src);
      if (!t) { setMsg({ t: 'No QR code found in that photo. Try a sharper, closer photo.', bad: true }); return; }
      const err = await handler.current(t);
      if (err) setMsg({ t: err, bad: true }); else done.current = true;
    };
    img.src = URL.createObjectURL(f);
  };

  return (
    <Modal open={open} onClose={onClose} label={title}>
      <h3>{title}</h3>
      <div className="cam"><video ref={video} playsInline muted autoPlay /><div className="frame"><div className="scan" /></div></div>
      <p className="small" id="scMsg" style={{ margin: 0, color: msg.bad ? 'var(--bad)' : undefined }}>{msg.t}</p>
      <label className="btn sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>Use a photo of the QR instead<input type="file" id="scFile" accept="image/*" hidden onChange={fromPhoto} /></label>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button></div>
    </Modal>
  );
}
