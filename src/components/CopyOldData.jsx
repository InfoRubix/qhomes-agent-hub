'use client';
// HQ: one button that copies everything from the old version into the new one.
import { useState } from 'react';
import Modal from './Modal';
import { copyEverythingFromLegacy } from '@/lib/migrate-old';

export default function CopyOldData() {
  const [step, setStep] = useState(null); // null | 'ask' | 'busy' | { result } | { error }
  const run = async () => {
    setStep('busy');
    try {
      const r = await copyEverythingFromLegacy();
      setStep(r ? { result: r } : { error: 'There is no data in the old version to copy.' });
    } catch (e) {
      const where = e.step ? ' (while ' + e.step + ')' : '';
      setStep({ error: (e.code === 'permission-denied' ? 'Firebase said no' + where + '. Check that the newest firestore.rules is published, wait a minute, then try again.' : 'The copy stopped' + where + ': ' + e.message) });
    }
  };
  const r = step && step.result;
  return (
    <div className="card" style={{ maxWidth: 720 }}>
      <div className="hd"><h3>Bring over the data from the old version</h3></div>
      <p className="muted" style={{ marginTop: 0 }}>
        Copies the Academy, listings, co-broke requests, leads, deals, agents&apos; REN, phone, bio and photo, the Takwim,
        meeting rooms and the company details into the new, safer storage. The old version keeps its copy.
      </p>
      <button type="button" className="btn primary" id="copyOld" onClick={() => setStep('ask')}>Copy everything from the old version</button>

      <Modal open={!!step} onClose={() => step !== 'busy' && setStep(null)} label="Copy from the old version">
        {step === 'ask' && (<>
          <h3>Copy everything from the old version?</h3>
          <p className="small muted" style={{ margin: 0 }}>
            Do this once. Running it again puts the old values back over any change made in the new version since.
            The Academy is only copied if the new Academy is still empty.
          </p>
          <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="copyGo" onClick={run}>Copy now</button></div>
        </>)}
        {step === 'busy' && (<><h3>Copying…</h3><p className="muted" style={{ margin: 0 }}>This takes a few seconds. Keep this page open.</p></>)}
        {r && (<>
          <h3>{r.failed.length ? 'Copy finished, with problems' : 'Copy finished'}</h3>
          <ul className="list-reset small" id="copyResult">
            {r.academy && <li>Academy: {r.academy.subjects} subjects, {r.academy.lessons} lessons, progress of {r.academy.people} people</li>}
            {!r.academy && <li>Academy: already had lessons, left as it is</li>}
            <li>Listings: {r.listings}</li><li>Co-broke requests: {r.cobroke}</li><li>Leads: {r.leads}</li>
            <li>Deals: {r.deals}</li><li>Profiles: {r.profiles}</li>
            <li>Takwim programs: {r.programs || 0}</li><li>Meeting rooms: {r.rooms || 0} (bookings: {r.bookings || 0})</li><li>Business cards: {r.cards || 0}, baju orders: {r.baju || 0}</li>{r.teams ? <li>Teams: {r.teams}</li> : null}
            <li>Challenges: {r.challenges || 0} (points: {r.points || 0}, proof: {r.subs || 0}, leader checks: {r.verifs || 0})</li><li>Events: {r.events || 0} (attendance records: {r.attendance || 0})</li>{r.awards ? <li>Yearly awards: copied</li> : null}
          </ul>
          {r.skipped.length + (r.academy ? r.academy.skipped.length : 0) > 0 && (
            <p className="small" style={{ margin: 0, color: 'var(--warn)' }}>
              Not copied, because no invited person has this exact name: {[...new Set([...r.skipped, ...(r.academy ? r.academy.skipped : [])])].join(', ')}.
              Fix the name in the old version (or invite them), then copy again.
            </p>
          )}
          {r.failed.length > 0 && (
            <div className="small" id="copyFailed" style={{ marginTop: 8, color: 'var(--bad, #b42318)' }}>
              <b>Firebase refused {r.failed.length} record{r.failed.length > 1 ? 's' : ''}</b> (everything else was copied). Send this list to your developer:
              <pre style={{ whiteSpace: 'pre-wrap', maxHeight: 160, overflow: 'auto', userSelect: 'all' }}>{r.failed.slice(0, 30).map((x) => x.path + '  →  ' + x.code).join('\n')}{r.failed.length > 30 ? '\n… and ' + (r.failed.length - 30) + ' more' : ''}</pre>
            </div>
          )}
          <div className="row"><button type="button" className="btn primary" data-close>OK</button></div>
        </>)}
        {step && step.error && (<><h3>Could not copy</h3><p style={{ margin: 0 }}>{step.error}</p><div className="row"><button type="button" className="btn primary" data-close>OK</button></div></>)}
      </Modal>
    </div>
  );
}
