# App code (engine)

The app's code, split by feature. `npm run dev` and `npm run build` join these files
in number order into `public/engine.js`, which the page loads.

All files share one scope, like the old single `<script>`: a function written in one
file can be used from any other file. Keep the numbers: the order matters.

| File | What it does | Lines |
|---|---|---|
| `01-brand.js` | YouTube thumbnail fallback and the QHomes logo mark | 20 |
| `02-app-data.js` | Empty app data (S, X, ME), filled from Firestore after sign-in | 17 |
| `03-shell.js` | Page shell: sidebar, header and layout helpers | 24 |
| `04-views.js` | Main screens of the app | 64 |
| `05-lesson-videos.js` | Academy lesson videos (YouTube link or video file) | 220 |
| `06-academy.js` | Academy subjects, lessons, quizzes and progress | 433 |
| `07-teams.js` | Branches and teams (HQ sets them up) | 99 |
| `08-modal-toast.js` | Pop-up window (modal) and short messages (toast) | 12 |
| `09-router.js` | Router: picks the screen from the #address | 27 |
| `10-features-setup.js` | Icons and titles for the extra features | 26 |
| `11-takwim.js` | Takwim (company calendar) | 19 |
| `12-attendance.js` | Events and attendance (agent side) | 19 |
| `13-rooms.js` | Meeting room booking | 26 |
| `14-card-baju.js` | Business card and baju (uniform) orders | 31 |
| `15-leader.js` | Team leader screens | 14 |
| `16-admin-cms.js` | HQ admin: attendance and awards | 84 |
| `17-suspended.js` | Screen shown to suspended accounts | 20 |
| `18-login.js` | Google sign-in screen | 32 |
| `19-roles-nav.js` | Sidebar menu for each role (agent, leader, HQ) | 44 |
| `20-qr-public-files.js` | QR codes, camera scan, public QHomeProp page, files | 190 |
| `21-listings-leads-deals.js` | Listing photos and details, lead follow-up, deals, firm details | 279 |
| `22-bindings.js` | Connects screens to their buttons | 124 |
| `23-interactions.js` | Button clicks and form actions | 223 |
| `24-data-store.js` | Central data store and the Q.* query helpers | 117 |
| `25-people-store.js` | Per-person data, co-broke requests, check-ins | 190 |
| `26-dashboards.js` | Dashboards for agent, leader and HQ | 388 |
| `27-firebase.js` | Firebase: sign-in, loading and saving (QHomesAgentHub-DB) | 151 |
