# Moving QHomes Agent Hub to React

The app is being rewritten from one big script (`src/engine/`, shown at `/legacy`) into
React pages and components. While this happens, both versions sit side by side:

- **New React app**: `/login`, `/dashboard`, `/academy` … (pages in `src/app/(main)/`)
- **Old app**: `/legacy`, complete and unchanged, so nothing is lost meanwhile

A screen that is not converted yet shows a short note with a link to the same screen
in the old app. When every screen is converted, `/legacy` and `src/engine/` are deleted.

## Stages

| Stage | What gets converted | Status |
|---|---|---|
| 1 | Foundation: sign-in, roles, sidebar menu, header, phone menu, pop-ups, messages, suspended screen | **Done** |
| 2 | Video Academy (agent) + Academy in HQ admin, with a one-click copy of the old Academy data | **Done** |
| 3 | Listings and co-broke, leads, deals, QHomeProp page, public pages (`/p#…`), HQ Approvals and Leads | **Done** |
| 4 | Challenges, events and attendance, QR check-in and agent QR, Takwim, meeting rooms | **Done** |
| 5 | Business card and baju, team leader screens | **Done** |
| 6 | HQ admin: agents, teams, approvals, awards, baju, venue QR; the three dashboards | **Done** (editing the company details is still in the old version) |
| 7 | Move the data from `app/live` into the new collections, publish the new rules, delete `/legacy` | **Part done**: the copy button copies everything; publishing the rules and deleting `app/live` / `/legacy` wait for go-live |

After each stage: HQ, a team leader and an agent sign in and try the converted screens.

## Why the database changes too

Today everything (listings, points, attendance, approvals…) is saved in **one** Firestore
document, `app/live`. That causes two real problems:

1. **Security**: the rules can only say "registered people may write `app/live`". Anyone
   signed in could, with browser tools, give themselves points, approve their own
   requests or wipe everything. The screens hide HQ buttons, but hiding is not protection.
2. **Size**: one Firestore document holds at most 1 MB. As data grows, saving will fail.

So each kind of record gets its own collection, and `firestore.rules` checks **who** may
change **which** record.

## New collections

`me` = the signed-in person's Gmail. "Leader of X" = a user whose role is `leader` and whose
team is X's team.

| Collection | One document per | Who can read | Who can write |
|---|---|---|---|
| `users/{gmail}` | person: name, role, team, branch, status, joined, suspension | self, leaders, HQ | HQ only |
| `profiles/{gmail}` | person: REN, phone, photo, bio (a new bio waits in `bioPending` for HQ), page slug, uid | registered | self (not the live bio), HQ |
| `profiles/{gmail}/private/info` | IC number `{ ic: '900101-14-5678', at }` (agents and leaders; asked with REN and phone) | self, HQ | self (only `ic`/`at`, 12-digit format), HQ |
| `org/settings` | branches, teams, attendance rules, firm details, shirt options, listing grades, HQ poster designs (`posterTpls`: id, n, bg photo, ink) | registered | HQ |
| `subjects/{id}`, `lessons/{id}` | academy subject / lesson | registered | HQ |
| `progress/{gmail}` | lesson progress and quizzes passed | self, their leader, HQ | self, HQ |
| `listings/{id}` | listing (`agent` = gmail). New ones wait for HQ; the agent can only move an approved one between Active / Booked / Sold | registered | agent, HQ |
| `listings/{id}/private/owner` | the property owner's name and phone | that agent, HQ | that agent, HQ |
| `leads/{id}` | lead (agent = gmail) | agent, their leader, HQ | agent |
| `cobroke/{id}` | co-broke between two agents (`open_{listing}` = accepted open co-broke; older ids = old requests) | open ones: registered; old ones: the two agents, HQ | any other agent accepts an open, Active listing at the set split (first wins); listing agent or HQ removes it |
| `deals/{id}` | closed deal | agent, co-broke partner, agent's leader, HQ | agent, HQ |
| `challenges/{id}` | challenge and its tasks; `poster` (photo id) and `posterSpec` (template + poster text, so HQ can edit a template poster again) | registered | HQ |
| `submissions/{id}` | photo/link proof for a task | agent, their leader, HQ | agent creates; HQ/leader decides |
| `verifications/{id}` | "ask leader to verify" request | agent, their leader, HQ | agent creates; leader decides |
| `points/{id}` | points earned | registered | leader/HQ, or a valid QR check-in |
| `events/{id}` | Monday / QHomes / Manager / Friday event | registered | HQ (Friday: that team's leader) |
| `attendance/{event}__{gmail}` | one person at one event | registered | HQ/leader; agent only with a valid QR code |
| `venueCodes/{event}` | the secret behind the rotating QR | HQ/leader | HQ/leader |
| (approvals) | not a collection: HQ Approvals lists profiles with a `bioPending`, and any older listings still "Pending approval". Since 31 Dec 2026 new listings are "Active" at once (no HQ approval); saving an older waiting or declined listing makes it Active | | |
| `programs/{id}` | Takwim entry | registered | HQ |
| `rooms/{id}`, `bookings/{id}` | meeting room (with its place) / booking | registered | rooms: HQ; bookings: team leaders and HQ create, owner or HQ changes |
| `requests/{id}` | business card request (one per request) or baju order | owner, their leader, HQ | owner creates (and edits a waiting card); a baju order starts at st 2 (sent to HQ); only HQ updates |
| `public/{slug}` (+ `enq`) | public QHomeProp page (no Gmail, no owner details); `_firm` = company details | anyone; `enq`: that agent, HQ | that agent (uid in the page), HQ; anyone may send an `enq` |
| `photos/{id}`, `files/{id}` | pictures and proof files | photos: anyone; files: registered | photos: uploader (`u` = uid) or HQ deletes |
| `awards/{year}` | the year's award tables (from a CSV or from the deals) | registered | HQ |
| `favs/{gmail}` | a person's private favourite listings | self | self |
| `reminders/{kind}__{gmail}` | an "inactive" or "Academy" reminder that HQ marked as handled | HQ | HQ |
| `nudges/{id}` | a reminder from a leader to one of their agents | that agent, the sender, HQ | leader (own team) or HQ creates; the agent marks it seen |

### Stage 3 notes

- Old links `/#p/name` open the new public page `/p#name` (and `/p#name/listing-id` for one listing).
- Each agent's public page is rebuilt by their own app whenever their active listings, approved
  co-broke listings or profile change, and by HQ's app when HQ approves a listing or a bio.
- Enquiries from the public page become leads the next time the agent has the app open (checked every 2 minutes).
- Not moved yet: challenge points for "Listing published" / "Co-broke approved" (stage 4), dashboard
  numbers (stage 6) and editing the company details (still in the old HQ Agents tab, stage 6).
- One-time copy from the old version: HQ Dashboard → **Copy everything from the old version**
  (src/lib/migrate-old.js). It reads `app/live` and copies listings (owner contact into the private part),
  co-broke, leads, deals, profiles (REN, phone, bio, photo, waiting bio), company details and, if the
  Academy is still empty, the Academy. Old people are matched to invited users by **exact name**;
  names that don't match are listed and skipped. Running it again overwrites the same records (no duplicates).
  For this, firestore.rules lets HQ create profiles, listings, co-broke, leads and deals in anyone's name.

### Stage 4-6 notes (30 Dec 2026)

- Done: Takwim (`programs`), meeting rooms (`rooms`, `bookings`), business card and baju (`requests`),
  HQ Agents (`users`), Branches & teams (`org/settings`), HQ Baju orders. Each has rules in firestore.rules.
- Leaders have a Card & baju menu item for their own card and baju. Since Dec 2026 orders from agents and leaders go straight to HQ: no team-leader approval step.
- Bookings are no longer released automatically after 15 minutes (that needs a server); people check in or cancel.
- The one-time copy also brings over programs, rooms, upcoming bookings, cards, baju orders and branches/teams.
- (Done since then, see below.)

### Challenges, attendance, awards, team, dashboards (30 Dec 2026)

- Challenges (`/challenges`, HQ `/admin/challenges`): tasks are worth points once each
  (id `{challenge}__{task}__{gmail}`). Proof (link or photo) goes to HQ; "ask my leader" goes to the leader;
  venue and automatic tasks (lesson watched 90%+, approved listing, approved co-broke, own deal) are
  checked by the agent's own app and the rules re-check each one.
- Attendance (`/attendance`, HQ `/admin/attendance`, QR screen `/admin/qr`): Monday circle, Takwim programs
  and the leader's Friday gathering. Check-in by scanning the rotating venue QR (changes every 30 s,
  the previous code still works) or by selfie. Leaders and HQ can also take attendance by hand.
- Awards (`/admin/awards`): from a CSV or from the deals; top-10 tables and PNG posters.
- Team overview (`/team`, leader): table of the team, verifying tasks (also by scanning an agent's QR),
  taking attendance, Friday gathering QR, and agents at risk with a "remind" button.
- Dashboards: HQ, leader and agent dashboards use the real data above.
- The one-time copy also brings challenges, points, proof, verify requests, events, attendance,
  attendance rules and awards.

### Minutes 3.2 and 3.5 (Priority 1, 30 Dec 2026)

- Challenges: `agents` (picked agents; empty = everyone in the scope), `must` (Mandatory / Optional) and
  `poster` (a photo id). The rules only accept points, proof and verify requests from picked agents.
- Takwim programs can have several venues (`vs`). Each venue has its own rotating QR code
  (`venueCodes/{event}` for the first venue, `venueCodes/{event}@{n}` for the others). A check-in saves the
  venue (`vi`, `vn`) and the agent's team leader (`lead`, `leadName`).
- `profiles/{gmail}.seen`: the last day the person opened the app.
- Reminders (HQ menu → Reminders, and dashboard cards): agents inactive for 60 days and agents who have not
  watched the Academy for 30 days. The numbers and what counts as "active" are in src/lib/reminders.js.

### Minutes 3.4 to 3.8 (Priority 2, 30 Dec 2026)

- Shirts: HQ sets the options in Baju & cards (`org/settings.shirts`: id, name, picture, sizes, price,
  description). With none set, the old "QHomes Official Jersey" shows. A baju order saves `shirt`,
  `shirtName` and `price`.
- Business cards: one `requests` record per request (new ids `card…`; older ones stay `card-{gmail}`),
  with `qty` (1-5 boxes of printed cards). The newest approved card is the live one. An agent can change
  a card only while it waits; "Request more cards" starts a new record. HQ sees the full card history.
  The preview always shows the QR, so it matches the printed card.
- Listings: `cat` (Buy / Sell / Project / Other; a listing without one counts as Sell) and `grade`
  (options in `org/settings.grades`, default A, B, C; HQ edits them in Branches & teams).
- Favourites: `favs/{gmail}` `{ ids, at }`, read and written only by that person.
- Co-broke is now "open co-broke" (client request, 30 Dec 2026): the listing agent ticks "Open for co-broke"
  and picks the split (`listing.cobShare` = the co-agent's %, 30-70, default 50). Any other agent taps
  Accept and it is approved at once: `cobroke/open_{listing id}` with `kind: 'open'`, `state: 'approved'`.
  The first agent wins (the rules refuse a second one); everyone can see who took it; the listing agent
  (or HQ) can remove the co-agent so the listing opens again. The request / approve / counter flow and
  the "Co-broke requests" tab are gone; old records are kept and still count for deals and public pages.
- Public page: a "Interested? Let's talk!" footer leading to the listings and a new sell form
  (`/p#slug/sell`). Enquiry and sell forms need the visitor's tick (`ok: true`); the rules refuse them
  without it. Sell enquiries arrive as leads with the name "Owner" if none was given.
- Takwim: All programs / My programs. "My programs" for HQ = programs they added; for a leader or agent =
  their team's Manager's Programs plus programs they checked in to.
- Meeting rooms: each room has a `place` (HQ sets it), with a place filter. Open 24 hours, up to 7 days
  ahead, 1-8 hours a booking. A booking can run past midnight; the clash check uses real start and end
  times (src/lib/rooms.js `clashes`). Only team leaders and HQ can book (the rules enforce it).

### QR check-in without a server

The QR screen writes the current code to `venueCodes/{event}`, which agents **cannot read**.
When an agent scans, the app writes `attendance/{event}__{me}` with the scanned code, and the
rule only allows it if the code matches `venueCodes/{event}`. So a check-in can't be faked
from home, and no paid Cloud Functions are needed.

## Challenge page and posters (Dec 2026)

- New, Edit and Run again open their own page, `/admin/challenges/edit` (`?id=` or `?again=`), instead of a pop-up.
  Leaving the page keeps a new or draft challenge as a draft; a live challenge asks before leaving unsaved changes.
- Posters: pick a ready template (`src/lib/poster.js`: Navy & gold, Gold spotlight, Clean white, Bold split) or one of
  HQ's own designs, edit the text (left empty, it follows the challenge), portrait 1080 × 1350. The poster is drawn in the
  browser and saved as a normal photo. Uploading a finished poster still works. HQ and agents can download it.
- No firestore.rules change was needed (HQ already writes `challenges` and `org/settings`; photos as before).
- Poster kinds: Launch and Last-chance reminder on the challenge page; Winners on the winners page. Every template works
  for every kind, and any poster can have a picture (`posterSpec.pic`, a photo id).
- Winners: `/admin/challenges/winners?id=` (HQ). The top agents by points are suggested; HQ sets how many (1–20), reorders
  or swaps them, writes a message and makes a winner poster. Saved on the challenge as `winners` [{ email, name, team, pts }]
  and `announce` { at, upd, by, note, poster, posterSpec, key }. Agents see "Winners announced" cards (last 60 days) on
  their Challenges page. No firestore.rules change (HQ writes challenges; everyone invited reads them).
