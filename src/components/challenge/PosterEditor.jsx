'use client';
// The poster part of the challenge and winners pages: pick the kind (launch, reminder, winners) and a
// template (built-in or HQ's own design), add a picture, change the text, see it live, download it.
// Or upload a finished poster, or have none.
import { useEffect, useRef, useState } from 'react';
import Modal from '@/components/Modal';
import MoreMenu from '@/components/MoreMenu';
import Photo from '@/components/Photo';
import { BUILTIN, KINDS, PH, PW, autoText, drawPoster, fieldsFor, finalText, posterImages, saveMyTemplates } from '@/lib/poster';
import { POSTER_MB, removePhoto, savePoster } from '@/lib/photos';

export const slug = (s) => (String(s || 'challenge').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'challenge') + '-poster.jpg';
export function downloadData(url, name) {
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

// A small live preview of one template, used as a button in the template list.
function Thumb({ tpl, pd, text, mine, on, onPick, label, menu }) {
  const cv = useRef(null);
  const key = JSON.stringify([text, pd]) + tpl + (mine || []).length;
  useEffect(() => { let live = true; const t = setTimeout(() => { if (live && cv.current) drawPoster(cv.current, { ...pd, tpl }, text, mine); }, 140); return () => { live = false; clearTimeout(t); }; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={'ptpl' + (on ? ' on' : '')} data-tpl={tpl}>
      <button type="button" className="ptpl-btn" aria-pressed={on} onClick={onPick}>
        <canvas ref={cv} width={216} height={270} aria-hidden="true" />
        <span>{label}</span>
      </button>
      {menu}
    </div>
  );
}

function AddTemplate({ open, onClose, mine, me, toast, onAdded }) {
  const [n, setN] = useState('');
  const [ink, setInk] = useState('light');
  const [file, setFile] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!n.trim()) { setErr('Give the design a name.'); return; }
    if (!file) { setErr('Choose the picture.'); return; }
    setBusy(true); setErr('');
    try {
      const bg = await savePoster(file, me.name);
      const t = { id: 't' + Date.now().toString(36), n: n.trim().slice(0, 40), bg, ink, by: me.email, at: Date.now() };
      await saveMyTemplates([...(mine || []), t]);
      toast(t.n + ' added to the templates.');
      onAdded('u:' + t.id); onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} label="Add your own design">
      <h3>Add your own design</h3>
      <p className="small muted" style={{ margin: 0 }}>Upload a background picture (for example made in Canva at 1080 × 1350). Keep the bottom half plain: the challenge text goes there.</p>
      <label className="field" htmlFor="ptN">Name<input id="ptN" maxLength={40} value={n} onChange={(e) => setN(e.target.value)} placeholder="e.g. Raya 2027" /></label>
      <label className="field" htmlFor="ptFile">Picture (JPG or PNG, up to {POSTER_MB} MB)<input id="ptFile" type="file" accept="image/jpeg,image/png" onChange={(e) => setFile(e.target.files && e.target.files[0])} /></label>
      <label className="field" htmlFor="ptInk">Text colour<select id="ptInk" value={ink} onChange={(e) => setInk(e.target.value)}>
        <option value="light">White text (for a dark picture)</option>
        <option value="dark">Navy text (for a light picture)</option>
      </select></label>
      <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
      <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn primary" id="ptSave" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Add design'}</button></div>
    </Modal>
  );
}

// form: the challenge (for the automatic text). kinds: which kinds can be picked here.
// track(id): a picture was uploaded here (the page removes it again if it is not kept).
export default function PosterEditor({ form, kinds = ['launch'], winners = [], mode, setMode, spec, setSpec, own, setOwn, track, mine, me, toast, busy }) {
  const cv = useRef(null);
  const ownIn = useRef(null);
  const picIn = useRef(null);
  const [upl, setUpl] = useState(false);
  const [picUpl, setPicUpl] = useState(false);
  const [add, setAdd] = useState(false);
  const [del, setDel] = useState(null);
  const [err, setErr] = useState('');
  const kind = spec.kind || kinds[0];
  const auto = autoText(form, kind, winners);
  const text = finalText({ ...spec, kind }, form, winners);
  const tpl = spec.tpl;
  const wfaces = winners.map((w) => ({ name: w.name, team: w.team, pic: w.pic || '' }));
  const pd = { kind, tpl, pic: spec.pic || '', winners: wfaces };
  const tplList = [...BUILTIN.map((t) => ({ tpl: t.id, n: t.n })), ...(mine || []).map((t) => ({ tpl: 'u:' + t.id, n: t.n, own: t }))];
  const key = JSON.stringify([text, pd]) + (mine || []).length + mode;
  useEffect(() => {
    if (mode !== 'tpl') return undefined;
    let live = true;
    const t = setTimeout(() => { if (live && cv.current) drawPoster(cv.current, pd, text, mine); }, 60);
    return () => { live = false; clearTimeout(t); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickOwn = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setUpl(true); setErr('');
    try { setOwn(await savePoster(file, me.name)); } catch (x) { setErr(x.message); }
    setUpl(false);
  };
  const pickPic = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setPicUpl(true); setErr('');
    try { const id = await savePoster(file, me.name); if (track) track(id); setSpec({ ...spec, kind, pic: id }); } catch (x) { setErr(x.message); }
    setPicUpl(false);
  };
  const download = async () => {
    try { const { full } = await posterImages(pd, text, mine); downloadData(full, slug(form.name + (kind === 'launch' ? '' : '-' + kind))); } catch (e) { toast(e.message); }
  };
  const removeTpl = async (t) => {
    try {
      await saveMyTemplates((mine || []).filter((x) => x.id !== t.id));
      removePhoto(t.bg);
      if (tpl === 'u:' + t.id) setSpec({ ...spec, tpl: BUILTIN[0].id });
      toast(t.n + ' removed from the templates.');
    } catch (e) { toast(e.message); }
    setDel(null);
  };

  return (
    <div className="card pstr" id="posterBox">
      <div className="hd"><h3>Poster</h3><span className="small muted">Portrait 1080 × 1350</span></div>
      <div className="seg" role="tablist" aria-label="Poster">
        {[['tpl', 'Use a template'], ['own', 'Upload my own'], ['none', 'No poster']].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} data-pmode={k} onClick={() => setMode(k)}>{l}</button>
        ))}
      </div>

      {mode === 'tpl' && <>
        {kinds.length > 1 && (
          <div className="field">Kind of poster
            <div className="seg pkinds">{kinds.map((k) => <button key={k} type="button" className={kind === k ? 'on' : ''} data-pkind={k} aria-pressed={kind === k} onClick={() => setSpec({ ...spec, kind: k })}>{KINDS[k]}</button>)}</div>
          </div>
        )}
        <div className="pprev"><canvas ref={cv} id="pCanvas" width={PW / 2} height={PH / 2} aria-label="Poster preview" role="img" /></div>
        <div className="field">Template
          <div className="ptpls" id="pTpls">
            {tplList.map((t) => (
              <Thumb key={t.tpl} tpl={t.tpl} pd={pd} text={text} mine={mine} on={tpl === t.tpl} label={t.n} onPick={() => setSpec({ ...spec, kind, tpl: t.tpl })}
                menu={t.own ? <MoreMenu id={'p:' + t.own.id} label={'Options for ' + t.n} items={[{ label: 'Remove design', act: 'remove', icon: 'trash', red: true, onClick: () => setDel(t.own) }]} /> : null} />
            ))}
            <button type="button" className="ptpl-add" id="pAddTpl" onClick={() => setAdd(true)}><b>＋</b><span>Add your own design</span></button>
          </div>
        </div>
        <div className="field">Picture (optional)
          <div className="ppic">
            {spec.pic ? <div className="ppic-img" id="pPicPrev"><Photo id={spec.pic} thumb alt="Poster picture" /></div> : <span className="small muted">{kind === 'winners' ? 'For example a group photo or the prize. Without one, the winners\' profile photos are used.' : 'For example the prize, the venue or a team photo.'}</span>}
            <input id="pPic" type="file" accept="image/jpeg,image/png" ref={picIn} onChange={pickPic} style={{ display: 'none' }} />
            <button type="button" className="btn sm" id="pPicBtn" disabled={picUpl} onClick={() => picIn.current && picIn.current.click()}>{picUpl ? 'Uploading…' : spec.pic ? 'Change picture' : 'Add a picture'}</button>
            {spec.pic && <button type="button" className="btn sm ghost" id="pPicDel" onClick={() => { const s = { ...spec }; delete s.pic; setSpec(s); }}>Remove</button>}
          </div>
        </div>
        <div className="ptext">
          <div className="hd" style={{ marginBottom: 4 }}><b>Poster text</b><span className="small muted">Left empty, it follows the challenge</span></div>
          {fieldsFor(kind).map(([k, l, max]) => (
            <label key={k} className="field" htmlFor={'pt_' + k}>{l}
              <input id={'pt_' + k} maxLength={max} value={spec[k] || ''} placeholder={auto[k] || (k === 'reward' ? 'Not shown' : '')} onChange={(e) => setSpec({ ...spec, kind, [k]: e.target.value })} />
            </label>
          ))}
          {fieldsFor(kind).some(([k]) => spec[k]) && <button type="button" className="btn sm ghost" id="pReset" style={{ alignSelf: 'flex-start' }} onClick={() => setSpec({ kind, tpl, ...(spec.pic ? { pic: spec.pic } : {}) })}>Use the challenge text again</button>}
        </div>
        <button type="button" className="btn" id="pDown" disabled={busy} onClick={download}>Download poster</button>
      </>}

      {mode === 'own' && (
        <div style={{ display: 'grid', gap: 10 }}>
          {own ? <div id="cPosterPrev" className="pown"><Photo id={own} alt="Challenge poster" className="poster-img" /></div> : <p className="small muted" style={{ margin: 0 }}>Upload a finished poster (JPG or PNG, up to {POSTER_MB} MB).</p>}
          <input id="cPoster" type="file" accept="image/jpeg,image/png" ref={ownIn} onChange={pickOwn} style={{ display: 'none' }} />
          <div className="row" style={{ justifyContent: 'flex-start' }}>
            <button type="button" className="btn sm" id="cPosterBtn" disabled={upl} onClick={() => ownIn.current && ownIn.current.click()}>{upl ? 'Uploading…' : own ? 'Replace poster' : 'Upload poster'}</button>
            {own && <button type="button" className="btn sm ghost" id="cPosterDel" onClick={() => setOwn('')}>Remove</button>}
          </div>
          <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>{err}</p>
        </div>
      )}
      {mode === 'none' && <p className="small muted" style={{ margin: 0 }}>Agents will see the challenge without a poster.</p>}

      {add && <AddTemplate open mine={mine} me={me} toast={toast} onClose={() => setAdd(false)} onAdded={(id) => setSpec({ ...spec, kind, tpl: id })} />}
      <Modal open={!!del} onClose={() => setDel(null)} label="Remove design">
        {del && <>
          <h3>Remove {del.n}?</h3>
          <p style={{ margin: 0 }}>It goes from the template list. Posters already made with it stay as they are.</p>
          <div className="row"><button type="button" className="btn" data-close>Cancel</button><button type="button" className="btn danger" id="pDelOk" onClick={() => removeTpl(del)}>Remove</button></div>
        </>}
      </Modal>
    </div>
  );
}
