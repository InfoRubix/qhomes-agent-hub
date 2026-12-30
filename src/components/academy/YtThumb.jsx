'use client';
// A YouTube thumbnail that tries the sharpest picture first and falls back if YouTube has none.
/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import { thumb } from '@/lib/youtube';

const SIZES = ['maxresdefault', 'sddefault', 'hqdefault', 'mqdefault'];

export default function YtThumb({ id, hd = false, className, alt = '' }) {
  const [i, setI] = useState(hd ? 0 : 3);
  const next = () => setI((k) => Math.min(k + 1, SIZES.length - 1));
  return (
    <img
      className={className}
      src={thumb(id, SIZES[i])}
      alt={alt}
      loading="lazy"
      // YouTube sends a tiny grey picture (120 px) when a size doesn't exist
      onLoad={(e) => { if (e.currentTarget.naturalWidth <= 120 && i < SIZES.length - 1) next(); }}
      onError={next}
    />
  );
}
