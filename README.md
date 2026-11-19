# QHomes Agent Hub

Front-end prototype of the internal system for QHomes Realty (Quality Homes Realty (M) Sdn. Bhd.), built by Rubix Technology.

Live: https://qhomes-agent-hub.netlify.app

## Modules
- **Video Academy** – per-agent login, lessons unlock one at a time (90% watched + quiz), watermarked player.
- **Listings & co-broke** – shared listing database, co-broke requests with commission split, approve / counter / reject.
- **QHomeProp pages** – public sales page per agent (`qhomeprop.my/<agent>`) with WhatsApp CTA and enquiry form.
- **Challenges** – HQ-built challenges; tasks proven by venue QR, leader scan, automatic events, photo upload or link submission.
- **Admin CMS** – agents, academy order, challenge builder, proof review, venue QR, approvals.

## Status
Front end only. Single self-contained `index.html` with sample data; nothing is saved between reloads.
QR codes and the camera view are simulated. See the spec doc for the planned Next.js + MySQL build.

## Run locally
Open `index.html` in a browser, or serve the folder with any static server.
