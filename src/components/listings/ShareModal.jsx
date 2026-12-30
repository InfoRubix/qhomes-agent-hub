'use client';
// Share one listing with a client (link + WhatsApp message).
import Modal from '../Modal';
import { useToast } from '../Toast';
import { rm } from '@/lib/listings';
import { pageUrl, waLink } from '@/lib/publicPage';

export default function ShareModal({ l, user, ren, onClose }) {
  const toast = useToast();
  if (!l) return <Modal open={false} onClose={onClose} />;
  const u = pageUrl(user.slug, l.id);
  const msg = `${l.title}\n${rm(l.price, l.rent)} · ${l.type}${l.beds ? ' · ' + l.beds + ' bed' : ''}${l.sqft ? ' · ' + (+l.sqft).toLocaleString() + ' sq ft' : ''}\nPhotos and details: ${u}\n\n${user.name}${ren ? ' (' + ren + ')' : ''}, QHomes Realty`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(u); toast('Link copied.'); } catch (_) { document.getElementById('shU')?.select(); toast('Select the link and copy it.'); }
  };
  return (
    <Modal open={!!l} onClose={onClose} label="Share this listing">
      <h3>Share this listing</h3>
      <p className="small muted" style={{ margin: 0 }}>Send this link to a client. They see the photos and details, and can WhatsApp you or send an enquiry. Owner details are never shown.</p>
      <label className="field" htmlFor="shU">Link<input id="shU" value={u} readOnly /></label>
      <div className="row">
        <button type="button" className="btn" data-close>Close</button>
        <button type="button" className="btn" onClick={copy}>Copy link</button>
        <a className="btn wa" target="_blank" rel="noopener noreferrer" href={waLink('', msg)}>Send on WhatsApp</a>
      </div>
    </Modal>
  );
}
