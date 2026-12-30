// One of the app's icons, e.g. <Icon name="home" />. The list is in src/lib/icons.js.
// Renders a plain <svg>, exactly like the old app, so the existing styles fit.
import { ICONS } from '@/lib/icons';

const cache = {};

// '<svg viewBox="0 0 24 24" stroke-width="2">…</svg>' → { props: { viewBox, strokeWidth }, inner: '…' }
function parse(name) {
  if (cache[name]) return cache[name];
  const svg = ICONS[name];
  if (!svg) return null;
  const m = svg.match(/^<svg([^>]*)>([\s\S]*)<\/svg>$/);
  const props = {};
  for (const [, key, value] of m[1].matchAll(/([\w-]+)="([^"]*)"/g)) {
    props[key.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = value;
  }
  return (cache[name] = { props, inner: m[2] });
}

export default function Icon({ name, ...rest }) {
  const icon = parse(name);
  if (!icon) return null;
  // The SVG contents are fixed text written by us (never user input), so this is safe.
  return <svg {...icon.props} {...rest} dangerouslySetInnerHTML={{ __html: icon.inner }} />;
}
