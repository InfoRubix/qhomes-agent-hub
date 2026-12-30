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
| 3 | Listings and co-broke, leads, deals, QHomeProp page, public pages (`/p/…`) | To do |
| 4 | Challenges, events and attendance, QR check-in and agent QR, Takwim, meeting rooms | To do |
| 5 | Business card and baju, team leader screens | To do |
| 6 | HQ admin: agents, teams, approvals, awards, baju, venue QR; the three dashboards | To do |
| 7 | Move the data from `app/live` into the new collections, publish the new rules, delete `/legacy` | To do |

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
| `profiles/{gmail}` | person: REN, phone, bio, photo, page slug | registered | self, HQ |
| `org/settings` | branches, teams, attendance rules, firm details | registered | HQ |
| `subjects/{id}`, `lessons/{id}` | academy subject / lesson | registered | HQ |
| `progress/{gmail}` | lesson progress and quizzes passed | self, their leader, HQ | self, HQ |
| `listings/{id}` | listing (owner = gmail) | registered | owner, HQ |
| `leads/{id}` | lead (agent = gmail) | agent, their leader, HQ | agent, HQ |
| `cobroke/{id}` | co-broke request between two agents | the two agents, HQ | the two agents (fixed fields) |
| `deals/{id}` | closed deal | registered | agent creates; HQ verifies |
| `challenges/{id}` | challenge and its tasks | registered | HQ |
| `submissions/{id}` | photo/link proof for a task | agent, their leader, HQ | agent creates; HQ/leader decides |
| `verifications/{id}` | "ask leader to verify" request | agent, their leader, HQ | agent creates; leader decides |
| `points/{id}` | points earned | registered | leader/HQ, or a valid QR check-in |
| `events/{id}` | Monday / QHomes / Manager / Friday event | registered | HQ (Friday: that team's leader) |
| `attendance/{event}_{gmail}` | one person at one event | registered | HQ/leader; agent only with a valid QR code |
| `venueCodes/{event}` | the secret behind the rotating QR | HQ/leader | HQ/leader |
| `approvals/{id}` | bio change etc. waiting for HQ | owner, HQ | owner creates; HQ decides |
| `programs/{id}` | Takwim entry | registered | HQ |
| `rooms/{id}`, `bookings/{id}` | meeting room / booking | registered | rooms: HQ; bookings: owner, HQ |
| `requests/{id}` | business card or baju order | owner, their leader, HQ | owner creates; leader/HQ update |
| `public/{slug}` (+ `enq`) | public QHomeProp page | anyone | that agent only |
| `photos/{id}`, `files/{id}` | pictures and proof files | as today | uploader, HQ |

### QR check-in without a server

The QR screen writes the current code to `venueCodes/{event}`, which agents **cannot read**.
When an agent scans, the app writes `attendance/{event}_{me}` with the scanned code, and the
rule only allows it if the code matches `venueCodes/{event}`. So a check-in can't be faked
from home, and no paid Cloud Functions are needed.
