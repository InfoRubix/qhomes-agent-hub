// The QHomes logo. variant "mark" = QH under a roof, "full" = with QHOMES REALTY text.
/* eslint-disable @next/next/no-img-element */
export default function Logo({ variant = 'mark', height = 40, style }) {
  const src = variant === 'full' ? '/brand/logo-full.png' : '/brand/logo-mark.png';
  return <img src={src} alt="QHomes Realty" style={{ height, width: 'auto', display: 'block', ...style }} />;
}
