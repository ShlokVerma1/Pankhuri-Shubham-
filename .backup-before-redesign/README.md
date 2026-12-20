# Dual-Celebration Scrollable Invitation Website

A mobile-first, zero-dependency scrollable family invitation website celebrating **Sister's Engagement** and **Baby Girl's 1st Birthday**.

## Files Overview

- `index.html` — Semantic HTML5 structure, sticky jump navigation, and bespoke inline SVG ornaments.
- `styles.css` — Mobile-first design system with distinct yet harmonious dual themes (Regal Berry-Rose & Champagne Gold for Engagement; Blossom Coral-Apricot, Buttercream & Soft Sky for 1st Birthday).
- `invitation-data.js` — Single editable file containing all names, dates, times, venues, schedules, first-year milestones, and photo slots.
- `app.js` — Safe DOM renderer that populates text via `textContent`, validates URLs/photo paths, and gracefully falls back to illustrated photo frames if images are unset or unavailable.

## How to Edit Invitation Details

1. Open `invitation-data.js` in any text editor.
2. Replace the placeholder text inside the quotes (`"..."`) under:
   - `meta` — Page title, top banner headline, and shared date/city summary.
   - `engagement` — Couple names, parents' names, ceremony time, venue, dress code, evening itinerary, and engagement photo slots.
   - `birthday` — Baby girl's name, parents' names, party & cake-cutting time, venue, theme, first-year milestones, party activities, and birthday photo slots.
   - `sharedDetails` — Combined timeline, shared venue arrival/parking note, and guest hospitality notes.
   - `closing` — Closing message, family signature, and contact note.
3. Keep all commas, colons, curly braces `{ }`, and square brackets `[ ]` intact.

## How to Add Photos

1. Create a folder named `photos` inside this project directory (next to `index.html`).
2. Place your `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, or `.avif` photos inside `photos/` (for example, `photos/couple-portrait.jpg`).
3. Update the matching `src` field in `invitation-data.js` to `"./photos/couple-portrait.jpg"` (or a valid `https://` image URL).
4. Leave `src: ""` for any slot you want to keep as an illustrated placeholder card.

## How to Add Map Links

- Paste a full `https://...` Google Maps or Apple Maps link into any `mapUrl` field in `invitation-data.js`.
- When `mapUrl` is left empty (`""`), the invitation automatically displays `"Directions link to be shared"`.

## Previewing Locally

- Double-click `index.html` to open directly in a browser (`file://`), or serve locally:
  ```bash
  python3 -m http.server 8080
  ```
  Then open `http://127.0.0.1:8080` in your browser.
