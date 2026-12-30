'use client';
// Real, scannable QR codes drawn on a <canvas>. The small QR library is loaded on first use.
const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
let loading = null;
function loadQrLib() {
  if (typeof window !== 'undefined' && window.qrcode) return Promise.resolve();
  if (!loading) {
    loading = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = QR_LIB; s.async = true; s.onload = ok; s.onerror = () => { loading = null; no(new Error('QR library did not load')); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

export function drawQR(cv, text) {
  if (!cv || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  const W = cv.width;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, W);
  loadQrLib().then(() => {
    const q = window.qrcode(0, 'M');
    q.addData(unescape(encodeURIComponent(String(text)))); q.make();
    const n = q.getModuleCount(), qz = 2, s = W / (n + qz * 2);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, W); ctx.fillStyle = '#071c4a';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(Math.floor((c + qz) * s), Math.floor((r + qz) * s), Math.ceil(s), Math.ceil(s));
  }).catch(() => { ctx.fillStyle = '#071c4a'; ctx.font = '13px sans-serif'; ctx.fillText('QR needs internet', 12, W / 2); });
}

export function downloadBlob(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
