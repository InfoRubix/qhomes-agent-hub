'use client';
// One-time copy of EVERYTHING from the old app (app/live) into the new collections (HQ only).
// Academy, listings (+ the owner contact in the private part), co-broke requests, leads, deals,
// profiles (REN, phone, bio, photo), bios waiting for HQ, Takwim, rooms, cards, baju, branches and teams,
// challenges (points, proof, verifications), events and attendance, attendance rules, awards and the company details.
// New ids start with "old-", so running it again copies the same records again (nothing is doubled),
// but it puts back the old values over any change made since. Remove after stage 7.
import { collection, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { copyAcademyFromLegacy, readLegacy, readLegacyX } from './migrate-academy';
import { publishPageOf } from './publicPage';
import { slugOf } from './auth';
import { TYPE, keyOf, trigOf } from './challenges';
import { attId, eidOf } from './attendance';

const oid = (x) => 'old-' + String(x);
const splitWho = (who, ph) => {
  const parts = String(who || '').split(' · ');
  return { who: parts[0] || 'Buyer', ph: String(ph || parts[1] || '').slice(0, 30) };
};

// Runs one read step; if Firebase refuses it, the error says which step it was.
async function step(name, fn) {
  try { return await fn(); } catch (e) { e.step = name; throw e; }
}

export async function copyEverythingFromLegacy() {
  const S = await step('reading the old data (app/live)', readLegacy);
  if (!S) return null;

  const users = await step('reading the invited people (users)', () => getDocs(collection(db, 'users')));
  const byName = new Map(users.docs.map((d) => [String(d.data().name || '').trim().toLowerCase(), { email: d.id, ...d.data() }]));
  const who = (name) => byName.get(String(name || '').trim().toLowerCase());
  const skipped = new Set();
  const need = (name) => { const u = who(name); if (!u && name) skipped.add(name); return u; };
  const writes = [];
  const n = { listings: 0, cobroke: 0, leads: 0, deals: 0, profiles: 0, programs: 0, rooms: 0, bookings: 0, cards: 0, baju: 0, challenges: 0, points: 0, subs: 0, verifs: 0, events: 0, attendance: 0, awards: 0 };

  // Academy (only when the new Academy is still empty, so lessons added since are kept)
  const failed = []; // [{ path, code }]: records Firebase refused; everything else is still copied
  const subs = await step('reading the Academy subjects', () => getDocs(collection(db, 'subjects')));
  let academy = null;
  if (subs.empty) {
    try { academy = await copyAcademyFromLegacy(); } catch (e) { failed.push({ path: 'Academy (subjects, lessons, progress)', code: e.code || e.message }); }
  }

  // Listings
  const listingIds = new Set();
  (S.listings || []).forEach((l) => {
    const u = need(l.owner);
    if (!u) return;
    const id = oid(l.id);
    listingIds.add(l.id);
    const { ownerName, ownerPhone, owner, req, id: _x, ...rest } = l;
    writes.push(['listings/' + id, {
      ...rest, agent: u.email, agentName: u.name || owner, status: l.status || 'Pending approval',
      date: l.date || '', hue: +l.hue || 200, ph: l.ph || [], cob: !!l.cob, at: Date.now(),
    }]);
    writes.push([`listings/${id}/private/owner`, { name: ownerName || '', phone: ownerPhone || '' }]);
    n.listings++;
  });

  // Co-broke requests
  (S.cobs || []).forEach((r) => {
    const f = need(r.from), o = need(r.owner);
    if (!f || !o || !listingIds.has(r.lid)) return;
    writes.push(['cobroke/' + oid(r.id), {
      from: f.email, fromName: f.name, fromRen: r.ren || '', lid: oid(r.lid), listing: r.listing || '', owner: o.email, ownerName: o.name,
      share: Math.min(70, Math.max(30, +r.share || 50)), note: r.note || '', state: r.state || 'requested', d: r.d || '', at: +r.id || Date.now(),
    }]);
    n.cobroke++;
  });

  // Leads
  (S.leadLog || []).forEach((l) => {
    const u = need(l.a);
    if (!u) return;
    const w = splitWho(l.who, l.ph);
    writes.push(['leads/' + oid(l.i), {
      agent: u.email, agentName: u.name, d: l.d || '', s: l.s || 'Other', l: l.l || 'General enquiry', who: w.who, ph: w.ph,
      m: l.m || '', st: l.st || 'New', fu: l.fu || '', notes: l.notes || [], at: +l.i || Date.now(),
    }]);
    n.leads++;
  });

  // Deals
  (S.deals || []).forEach((d) => {
    const u = need(d.a);
    if (!u) return;
    const cw = d.cw ? need(d.cw) : null;
    writes.push(['deals/' + oid(d.id), {
      agent: u.email, agentName: u.name, t: d.t || '', cat: d.cat || 'Subsale', price: +d.price || 0, d: d.d || '', comm: +d.comm || 0,
      cw: cw ? cw.email : '', cwName: cw ? cw.name : '', share: cw ? (+d.share || 50) : 100, lid: d.lid ? oid(d.lid) : null, at: +d.id || Date.now(),
    }]);
    n.deals++;
  });

  // Profiles: REN, phone, bio, photo; and a bio still waiting for HQ
  const pendingBio = new Map((S.approvals || []).filter((x) => x.k === 'QHomeProp bio' && x.a && x.bio != null).map((x) => [x.a, x.bio]));
  const names = new Set([...Object.keys(S.people || {}), ...pendingBio.keys()]);
  const profileOf = {};
  for (const name of names) {
    const p = (S.people || {})[name] || {};
    const u = who(name);
    if (!u) { if (p.ren || p.phone || p.bio || pendingBio.has(name)) skipped.add(name); continue; }
    const f = {};
    if (p.ren) f.ren = p.ren;
    if (p.phone) f.phone = p.phone;
    if (p.bio) f.bio = p.bio;
    if (p.pic) f.pic = p.pic;
    if (pendingBio.has(name)) { f.bioPending = pendingBio.get(name); f.bioAt = Date.now(); }
    if (!Object.keys(f).length) continue;
    profileOf[u.email] = { email: u.email, name: u.name, slug: slugOf(u.name), role: u.role, team: u.team || '', branch: u.branch || '', ...f };
    n.profiles++;
  }
  // merged, so the uid of people who already signed in to the new version is kept
  for (const [email, f] of Object.entries(profileOf)) writes.push(['profiles/' + email, f, true]);

  // Business cards (sent or approved) and baju orders
  for (const [name, p] of Object.entries(S.people || {})) {
    if (!p || (!p.card && !(p.baju || []).length)) continue;
    const u = who(name);
    if (!u) { skipped.add(name); continue; }
    const c = p.card;
    if (c && (c.status === 'pending' || c.status === 'approved')) {
      writes.push(['requests/card-' + u.email, { kind: 'card', who: u.email, whoName: u.name, team: u.team || '', name: c.name || u.name, ren: c.ren || '', phone: c.phone || '',
        email: c.email || u.email, tag: c.tag || '', tpl: c.tpl || 'navy', status: c.status, at: Date.now() }]);
      n.cards++;
    }
    (p.baju || []).forEach((b) => {
      writes.push(['requests/' + oid('bj' + b.id), { kind: 'baju', who: u.email, whoName: u.name, team: u.team || '', size: b.size || 'M', qty: +b.qty || 1, name: b.name || '', st: Math.min(4, Math.max(0, +b.st || 0)), at: +b.id || Date.now() }]);
      n.baju++;
    });
  }

  // Takwim programs, meeting rooms and bookings (from today on)
  const X = (await step('reading the old Takwim and rooms', readLegacyX)) || {};
  (X.programs || []).forEach((p) => {
    if (!p || !p.d || !p.t) return;
    const k = p.k === 'Manager' ? 'Manager' : 'QHomes';
    writes.push(['programs/' + oid(p.id != null ? p.id : p.d + p.t), { d: p.d, t: p.t, k, v: p.v || 'Venue to be confirmed', ...(p.time ? { time: p.time } : {}), ...(k === 'Manager' && p.team ? { team: p.team } : {}), by: 'old version', at: Date.now() }]);
    n.programs++;
  });
  (X.rooms || []).forEach((r) => { if (r && r.id && r.n) { writes.push(['rooms/' + oid(r.id), { n: r.n, cap: +r.cap || 6 }]); n.rooms++; } });
  const roomIds = new Set((X.rooms || []).map((r) => r && r.id));
  const t0 = new Date().toISOString().slice(0, 10);
  (X.bookings || []).forEach((b) => {
    if (!b || !b.date || b.date < t0 || b.hq || !roomIds.has(b.room)) return;
    const u = need(b.who);
    if (!u) return;
    writes.push(['bookings/' + oid(b.id), { date: b.date, room: oid(b.room), h: +b.h, len: +b.len || 1, why: b.why || '', who: u.email, whoName: u.name, in: !!b.in, at: Date.now() }]);
    n.bookings++;
  });

  // Branches and teams, added to any set up in the new version already
  if (S.org && ((S.org.branches || []).length || (S.org.teams || []).length)) {
    const cur = await step('reading the branches and teams', () => getDoc(doc(db, 'org', 'settings')));
    const o = cur.exists() ? cur.data() : {};
    const branches = [...new Set([...(o.branches || []), ...(S.org.branches || [])])];
    const teams = [...(o.teams || [])];
    (S.org.teams || []).forEach((t) => { if (t && t.name && !teams.some((x) => x.name === t.name)) teams.push({ name: t.name, branch: t.branch || '' }); });
    writes.push(['org/settings', { branches, teams }, true]);
    n.teams = teams.length;
  }

  // Challenges, points, proof sent to HQ and tasks waiting for a leader
  const chOf = new Map();
  (S.challenges || []).forEach((c) => {
    if (!c || c.id == null || !c.name) return;
    const id = oid('c' + c.id);
    const tasks = (c.tasks || []).filter((t) => t && t.t).map((t) => {
      const o = { t: t.t, type: TYPE[t.type] ? t.type : 'link', pts: +t.pts || 10 };
      if (o.type === 'auto') o.trig = trigOf(t) || 'Lesson completed';
      return o;
    });
    chOf.set(String(c.id), { id, tasks, name: c.name });
    writes.push(['challenges/' + id, { name: c.name, start: c.start || '', end: c.end || '', scope: c.scope || 'All branches', reward: c.reward || '', status: ['Live', 'Draft', 'Ended'].includes(c.status) ? c.status : 'Draft', tasks, by: 'old version', at: +c.id || Date.now() }]);
    n.challenges++;
  });
  const tiOf = (ch, t) => ch.tasks.findIndex((x) => x.t === t);
  (S.pointLog || []).forEach((e) => {
    const ch = chOf.get(String(e.c)), u = need(e.a);
    if (!ch || !u) return;
    const ti = tiOf(ch, e.t);
    const id = ti >= 0 ? keyOf(ch.id, ti, u.email) : `${ch.id}__x${slugOf(e.t)}__${u.email}`;
    writes.push(['points/' + id, { a: u.email, aName: u.name, team: u.team || '', branch: u.branch || '', c: ch.id, ti, t: e.t || '', p: +e.p || 0, d: e.d || '', src: 'old version', ref: '', at: Date.now() }]);
    n.points++;
  });
  (S.subs || []).forEach((s) => {
    const ch = [...chOf.values()].find((x) => x.name === s.ch), u = need(s.agent);
    if (!ch || !u) return;
    const ti = tiOf(ch, s.task);
    if (ti < 0) return;
    const rec = { a: u.email, aName: u.name, team: u.team || '', c: ch.id, cName: ch.name, ti, t: s.task, kind: s.kind === 'upload' ? 'upload' : 'link', val: String(s.val || ''), note: s.note || '', pts: +s.pts || ch.tasks[ti].pts, state: ['pending', 'approved', 'rejected'].includes(s.state) ? s.state : 'pending', d: '', at: +s.id || Date.now() };
    if (s.file) rec.file = s.file;
    writes.push(['submissions/' + keyOf(ch.id, ti, u.email), rec]);
    n.subs++;
  });
  (S.verifs || []).forEach((v) => {
    const ch = chOf.get(String(v.c)), u = need(v.a);
    if (!ch || !u) return;
    const ti = tiOf(ch, v.t);
    if (ti < 0) return;
    writes.push(['verifications/' + keyOf(ch.id, ti, u.email), { a: u.email, aName: u.name, team: u.team || '', c: ch.id, ti, t: v.t, p: +v.p || ch.tasks[ti].pts, st: v.st === 'verified' ? 'verified' : 'pending', d: v.d || '', ...(v.vd ? { vd: v.vd } : {}), at: +v.id || Date.now() }]);
    n.verifs++;
  });

  // Events and attendance (one letter per event per person in the old app)
  const progs = X.programs || [];
  (S.events || []).forEach((e, i) => {
    if (!e || !e.d || !e.t) return;
    const k = ['Monday', 'QHomes', 'Manager', 'Friday'].includes(e.k) ? e.k : 'QHomes';
    const pg = (k === 'QHomes' || k === 'Manager') && progs.find((x) => x && x.d === e.d && x.t === e.t);
    const ev = { d: e.d, t: e.t, k, ...(e.team ? { team: e.team } : {}), ...(pg ? { prog: oid(pg.id != null ? pg.id : pg.d + pg.t) } : {}) };
    const eid = eidOf(ev);
    writes.push(['events/' + eid, { ...ev, by: 'old version', at: Date.now() }]);
    n.events++;
    Object.entries(S.att || {}).forEach(([name, s]) => {
      const m = String(s || '')[i];
      if (!m || !'PLAE'.includes(m)) return;
      const u = who(name);
      if (!u) return;
      const how = (S.checkHow || {})[name + '|' + i] || '';
      const pic = (S.checkPic || {})[name + '|' + i];
      writes.push(['attendance/' + attId(eid, u.email), { ev: eid, d: e.d, t: e.t, k, team: e.team || '', who: u.email, whoName: u.name, wteam: u.team || '', wbranch: u.branch || '', m, how: how || (m === 'P' || m === 'L' ? 'Checked in' : ''), ...(pic ? { pic } : {}), by: 'old version', at: Date.now() }]);
      n.attendance++;
    });
  });

  // Attendance rules and the yearly awards
  if (S.rules) writes.push(['org/settings', { rules: { turn: +S.rules.turn || 15, min: +S.rules.min || 3, mon: +S.rules.mon || 60 } }, true]);
  if (S.awards && S.awards.year && Array.isArray(S.awards.rows)) {
    writes.push(['awards/' + S.awards.year, { year: String(S.awards.year), file: S.awards.file || 'old version', rows: S.awards.rows.slice(0, 2000), bad: S.awards.bad || [], elig: !!S.awards.elig, at: Date.now() }]);
    n.awards = 1;
  }

  // Company details
  if (S.firm && S.firm.name) writes.push(['public/_firm', { ...S.firm, updatedAt: Date.now() }, true]);

  // Save in groups of 400. If Firebase refuses a group, save its records one by one, so the rest
  // still gets copied and we learn exactly which record was refused.
  const opts = (merge) => (merge ? { merge: true } : {});
  for (let i = 0; i < writes.length; i += 400) {
    const chunk = writes.slice(i, i + 400);
    const b = writeBatch(db);
    chunk.forEach(([p, data, merge]) => b.set(doc(db, p), data, opts(merge)));
    try { await b.commit(); } catch {
      for (const [p, data, merge] of chunk) {
        try { await setDoc(doc(db, p), data, opts(merge)); } catch (e) { failed.push({ path: p, code: e.code || e.message }); }
      }
    }
  }

  // Rebuild the public pages of people who already signed in to the new version
  // (the others' pages are rebuilt the first time they sign in).
  const agents = [...new Set(writes.filter(([p]) => p.startsWith('listings/') && !p.includes('/private/')).map(([, d]) => d.agent))];
  for (const email of agents) await publishPageOf(email).catch(() => {});

  return { academy, ...n, skipped: [...skipped], failed };
}
