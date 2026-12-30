'use client';
// HQ: turn a YouTube playlist into lessons (titles from YouTube).
import { useState } from 'react';
import Modal from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { importPlaylist } from '@/lib/academy';
import { mapLimit, playlistId, ytPlaylistIds, ytTitle } from '@/lib/youtube';

export default function ImportPlaylistModal({ open, subjects, lessons, onClose, onDone }) {
  const toast = useToast();
  const [link, setLink] = useState('');
  const [into, setInto] = useState('');
  const [order, setOrder] = useState(false);
  const [msg, setMsg] = useState({ t: '', bad: false });
  const [busy, setBusy] = useState(false);

  const go = async () => {
    const list = playlistId(link);
    if (!list) { setMsg({ t: 'That link has no playlist in it. A playlist link contains "list=".', bad: true }); return; }
    setBusy(true);
    setMsg({ t: 'Reading the playlist…' });
    const ids = await ytPlaylistIds(list);
    if (!ids.length) { setMsg({ t: 'Could not read this playlist. Check that it is Public or Unlisted, not Private.', bad: true }); setBusy(false); return; }
    setMsg({ t: 'Found ' + ids.length + ' videos. Getting their titles…' });
    const [name, titles] = await Promise.all([
      ytTitle('https://www.youtube.com/playlist?list=' + list),
      mapLimit(ids, 4, (id) => ytTitle('https://www.youtube.com/watch?v=' + id)),
    ]);
    try {
      const r = await importPlaylist({ subjects, lessons, into, name, order, list, ids, titles });
      toast((into ? '' : 'Subject "' + (name || 'New subject') + '" made. ') + r.added + ' video' + (r.added === 1 ? '' : 's') + ' added'
        + (r.moved ? ', ' + r.moved + ' moved in from other subjects' : '') + '. Lengths are measured in the background.');
      onDone && onDone(r.sid);
      onClose();
    } catch (e) { setMsg({ t: 'Could not save: ' + e.message, bad: true }); setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} label="Import YouTube playlist">
      <h3>Import YouTube playlist</h3>
      <p className="small muted" style={{ margin: 0 }}>Paste the playlist link. Every video in it becomes a lesson, with its YouTube title. Videos that are already in the Academy are moved into this subject instead of being added twice, so agents keep their progress.</p>
      <label className="field">Playlist link<input inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.youtube.com/playlist?list=…" /></label>
      <label className="field">Put the videos in
        <select value={into} onChange={(e) => setInto(e.target.value)}>
          <option value="">A new subject, named after the playlist</option>
          {subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </label>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
        <input type="checkbox" checked={order} onChange={(e) => setOrder(e.target.checked)} /> Agents must watch in order (each video unlocks after the one before)
      </label>
      <p className="small" style={{ margin: 0, color: msg.bad ? 'var(--bad)' : undefined }} role="status">{msg.t}</p>
      <div className="row">
        <button type="button" className="btn" data-close>Cancel</button>
        <button type="button" className="btn primary" onClick={go} disabled={busy}>Import</button>
      </div>
    </Modal>
  );
}
