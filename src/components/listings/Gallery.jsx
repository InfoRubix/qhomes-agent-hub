'use client';
// Big photo with small ones underneath to switch between them.
import { useState } from 'react';
import Photo from '../Photo';
import House from './House';

export default function Gallery({ ph, title, hue }) {
  const [cur, setCur] = useState(0);
  if (!ph || !ph.length) return <div className="photo" style={{ aspectRatio: '16/7' }}><House hue={hue} /></div>;
  return (
    <div className="gal">
      <div className="galmain"><Photo id={ph[Math.min(cur, ph.length - 1)]} alt={title} /></div>
      {ph.length > 1 && (
        <div className="galthumbs">
          {ph.map((p, i) => (
            <button type="button" key={p} aria-label={'Photo ' + (i + 1)} onClick={() => setCur(i)}><Photo id={p} thumb /></button>
          ))}
        </div>
      )}
    </div>
  );
}
