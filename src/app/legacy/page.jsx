// /legacy: the complete OLD app, kept while its screens are rewritten in React.
// Delete this folder (and src/engine/, src/components/LegacyApp.jsx) after stage 7.
import LegacyApp from '@/components/LegacyApp';

export const metadata = { title: 'QHomes Agent Hub (old version)' };

export default function LegacyPage() {
  return <LegacyApp />;
}
