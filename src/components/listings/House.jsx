// The drawn house shown when a listing has no photo.
export default function House({ hue }) {
  const h = +hue || 200;
  return (
    <svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <rect x="0" y="86" width="200" height="14" fill={`hsl(${h} 30% 70%)`} />
      <path d="M40 86V50l30-24 30 24v36z" fill={`hsl(${h} 45% 45%)`} />
      <path d="M34 54l36-30 36 30" stroke="#e9b52e" strokeWidth="5" fill="none" strokeLinejoin="round" />
      <rect x="62" y="64" width="16" height="22" fill="#fff" opacity=".85" />
      <path d="M110 86V36h50v50z" fill={`hsl(${h} 40% 35%)`} />
      {[0, 1, 2].map((r) => [0, 1].map((c) => (
        <rect key={r + '-' + c} x={120 + c * 20} y={44 + r * 13} width="10" height="8" fill="#fff" opacity=".7" />
      )))}
    </svg>
  );
}
