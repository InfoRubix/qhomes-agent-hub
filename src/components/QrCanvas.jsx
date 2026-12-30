'use client';
// A QR code on a canvas. Redraws when `text` changes.
import { useEffect, useRef } from 'react';
import { drawQR } from '@/lib/qr';

export default function QrCanvas({ text, size = 232, label, id }) {
  const cv = useRef(null);
  useEffect(() => { if (cv.current && text) drawQR(cv.current, text); }, [text]);
  return <canvas ref={cv} id={id} width={size} height={size} aria-label={label || 'QR code'} data-qr={text || ''} />;
}
