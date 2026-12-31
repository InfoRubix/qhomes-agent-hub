'use client';
// "Download poster" for a saved challenge poster (HQ and agents).
import { usePhoto } from '@/lib/photos';
import { downloadData, slug } from './PosterEditor';

export default function PosterDownload({ id, name }) {
  const src = usePhoto(id);
  if (!src) return null;
  return (
    <button type="button" className="btn sm pdl" data-pdl={id} onClick={() => downloadData(src, slug(name))}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
      Download poster
    </button>
  );
}
