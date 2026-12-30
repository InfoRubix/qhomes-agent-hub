'use client';
// A photo from Firestore photos/{id}. `thumb` shows the small copy.
import { usePhoto } from '@/lib/photos';

export default function Photo({ id, thumb, alt, className }) {
  const src = usePhoto(id ? id + (thumb ? '-t' : '') : null);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={alt || ''} className={className} /> : <img alt={alt || ''} className={className} />;
}
