# QHomes Agent Hub

Internal system for QHomes Realty (Quality Homes Realty (M) Sdn. Bhd.): Video Academy,
listings and co-broke, QHomeProp pages, challenges, attendance, Takwim, meeting rooms,
business cards, baju orders and the HQ admin CMS. Built by Rubix Technology.

Built with **Next.js 16 + React 19**, data in **Firebase** (project QHomesAgentHub-DB),
hosted on **Netlify**.

## Run it on your computer

Needs Node.js 20 or newer.

```bash
npm install        # first time only: downloads the packages into node_modules/
npm run dev        # opens the app at http://localhost:3000 and reloads on every save
                   # (the old app is at http://localhost:3000/legacy)
```

## Put it online

```bash
npm run build      # makes the finished site in out/
npm start          # (optional) preview out/ at http://localhost:3000
```

Netlify runs `npm run build` itself on every push to GitHub (see `netlify.toml`).

## Folders

```
src/
  app/                 Pages (each folder = an address)
    layout.jsx         Outer HTML of every page: title, fonts, styles
    (main)/            The new React app (brackets: groups pages, not part of the address)
      login/           /login
      (signed-in)/     Pages that need sign-in: dashboard/, academy/, admin/agents/ …
    legacy/            /legacy: the complete OLD app, while screens are moved to React
  components/          Reusable React pieces: AppShell (sidebar + header), Modal, Toast, Icon, Logo …
  lib/                 Logic without screens: firebase.js, auth.jsx (sign-in), nav.js (menus), dates.js
  config/              Settings: firebase.js (which Firebase project)
  engine/              The OLD app's code, split by feature (deleted after the move)
  styles/              The app's styles, split by feature
public/                Files served as they are: logos in brand/, engine.js (made by the build)
scripts/               Build helpers for the old app's code
docs/                  REACT-MIGRATION.md: the plan, stages and new database layout
firestore.rules        Database security rules: paste into the Firebase console and Publish
```

## Security rules

`firestore.rules` is not uploaded automatically. After changing it, open
Firebase console > Firestore Database > Rules, paste the file and press **Publish**.
