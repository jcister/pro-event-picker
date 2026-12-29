# 🎉 Pro Event Picker

[![License: MIT](https://img.shields.io/badge/License-MIT-gold.svg)](./LICENSE)
[![Built with React + Three.js](https://img.shields.io/badge/Stack-React%20%7C%20TypeScript%20%7C%20Three.js-8C1D40.svg)](#tech-stack)
[![Open Source](https://img.shields.io/badge/Open%20Source-100%25%20Local%20%26%20Free-16A34A.svg)](#open-source--technical-disclosure)
[![Assisted by Google AI Studio](https://img.shields.io/badge/Built%20with-Google%20AI%20Studio-4285F4.svg)](#author--ai-assistance-disclosure)

> **Hi there!** **Pro Event Picker** is a free, open-source name picker, **Spin the Wheel**, and **3D Race** app made for **everyone**—no tech skills needed!  
> Use it for **quizzes, classroom recitations, birthday parties, holiday raffles, giveaways, live streams, team-building games, weddings, and big stage events.**

---

## 🌟 What's New

Here is what has been added and improved in the latest updates:

- **Official Brand Logo & App Icons** — Added custom Pro Event Picker branding across the favicon (`32×32`), iOS `apple-touch-icon` (`180×180`), PWA install icons (`192×192` & `512×512`), and the default in-app stage/wheel emblem (`/logo.png`).
- **2-Step Quick Setup Wizard & One-Click Occasion Templates** — When you first open the app, pick your vibe (_Classroom_, _Birthday & Party_, _Corporate / Gala_, _Holiday Party_, _Giveaway / Stream_, or _Team & Workshop_) and paste your names to jump right in. You can reopen it anytime from **Customize → Branding → Setup Wizard**.
- **4 Fun 3D Race Modes & Selectable Worlds** — Watch every name race live in 3D:
  - **3D Reindeer** (_Alpine Snow Village_ or _Northern Lights_)
  - **3D Ducks** (_Sunny Village River_ or _Sunset Lagoon_)
  - **3D Car Race** (_Night City_, _Desert Canyon_, or _Neon Synthwave_) — _replaces the old Starlight mode_
  - **3D Marble Run** (_Candy Land_ or _Outer Space_)
- **Pick Multiple Winners at Once** — Use the **Winners (− / +)** counter next to the draw button to pick 2, 3, or more winners in one go.
  - On the **Wheel**, winners are drawn one after another automatically.
  - On the **3D Race**, you get a **Final Placements** podium showing 1st, 2nd, 3rd place and beyond—with quick buttons to keep, remove, or void/restore any winner.
- **Bright Light Modes & More Themes** — Now includes **10 stage themes** (including 3 bright light modes for classrooms and daytime parties, plus _Neon Arcade Party_ for streams) and **8 wheel color palettes**.
- **Custom Fonts, Text Size & Readability Check** — Pick friendly fonts for headings, body text, and script titles, adjust text size (**80%–140%**), and choose a custom text color with an automatic low-contrast warning.
- **Custom Group Labels** — Change the secondary column label to match your event (_Department_, _Section_, _Team_, _Table_, _Group / Team_, or **Hide field** if you only have names).
- **New `Pacing` Tab & Live Race Controls** — Fine-tune spin/race length and volume under **Customize → Pacing**, plus live **Speed (`0.5×–2×`)**, **Graphics Quality**, and **Theater Mode** fullscreen right on the 3D race track.
- **Render Hosting Ready & ES Module Update** — Added `render.yaml` for easy static deployment on Render and updated `vite.config.ts` to use `import.meta.dirname`.

---

## 💡 What You Can Use It For

- **Quizzes & Classrooms** — Call on students fairly using the bright _Classroom_ look, easy-to-read fonts, and _Section_ labels.
- **Parties & Birthdays** — Run prize giveaways and party games with cheerful pastel colors, falling petals, and fun races.
- **Raffles & Fundraisers** — Draw one or many winners transparently on a laptop, TV, or big LED projector screen.
- **Live Streams & Gaming Nights** — Match the energy with the _Neon Arcade Party_ theme, _3D Car Race_, and instant chat shoutouts.
- **Workshops & Team Meetings** — Pick volunteers, icebreaker order, or standup speakers in seconds.
- **Holiday & Company Events** — Upload your logo, switch to _Corporate / Gala_ or _Holiday Party_, and export the official winners list to Excel.

---

## 🧭 Simple Guide: How to Use & Navigate

You don't need to create an account to use the web app—everything saves automatically right inside your browser! You can also **install it as a standalone app (PWA)** using your browser's **Install** button (Chrome/Edge) or **Add to Home Screen** (iOS/Android) to run it offline at event venues after your first visit.

### Step 1: Quick Setup (First Time)

When you open the app, a friendly **2-step Quick Setup** pops up:

1. **Pick your occasion** (like _Classroom_, _Birthday & Party_, or _Corporate / Gala_). This automatically sets colors, fonts, and wording for you.
2. **Paste your list of names** (one per line) and choose **Spin the Wheel** or **3D Race**, plus how many winners you want. Leave the box blank if you just want to test with sample names!
3. Click **Launch Stage**. _(You can skip this or reopen it later anytime under **Customize → Branding → Setup Wizard**.)_

### Step 2: Navigating the Screen

The screen is split into two simple areas:

- **Left / Main Stage** — Where the Wheel or 3D Race lives, with the big **Spin the Wheel / Start Race** button, the **Winners (− / +)** counter, **Shuffle**, **Sound**, and **Effects** buttons.
- **Right Panel (4 Easy Tabs):**
  1. **Entries** — Add, edit, remove, or search participants.
  2. **Winners** — View everyone who has won, undo or void a draw, and download your winners list.
  3. **History** — Save snapshots of your event and revisit past draws (great for multi-day events!).
  4. **Customize** — Change how everything looks, sounds, and reads.

### Step 3: Adding Your Names (`Entries` Tab)

You have three easy ways to add people:

- **Type one by one** — Great for last-minute guests.
- **Bulk Paste** — Paste a list straight from Notepad, Google Docs, or chat. Groups/teams are optional (you can paste just names, or `Name - Team` / `Name, Team`).
- **Import Excel / CSV** — Click **Import Excel / CSV** to upload `.xlsx`, `.xls`, or `.csv` files.
  - The app automatically detects your columns (like `Name` and `Group / Team`) and lets you preview them first.
  - **Duplicate Check:** If the same name appears twice, the app flags it so you can double-check or skip duplicates in one click.
  - Click the small color dot next to any name to give them a custom color on the wheel or race track!

### Step 4: Making It Yours (`Customize` Tab)

The **Customize** tab is neatly organized into **4 sub-tabs**:

- **Branding** — Apply a _Quick Occasion Template_, reopen the _Setup Wizard_, save/load your own **Event Presets** (`.json` files you can share between laptops), rename the group label (_Department_, _Section_, _Team_, _Table_, or hide it), edit your titles, and pick a built-in icon or upload your own square (`1:1`) logo.
- **Theme** — Choose from 10 light & dark stage themes (or pick your own custom colors), select a **Wheel Palette**, pick your **3D Race** style, turn on **Sparkles / Snow / Petals / Off**, and tweak **Fonts & Text** (font styles, text color with contrast warning, and text size).
- **Message** — Customize the congratulations message shown when someone wins. Use `{name}` and `{department}` placeholders. If a winner has no group/team, the app **automatically uses the cleaner no-group message** so it never reads awkwardly!
- **Pacing** — Adjust how long the wheel spins (`4–12s`), how long the 3D race lasts (`5–30s`), and the sound effects volume.

### Step 5: Running the Draw on Stage

1. Choose **Spin the Wheel** or **3D Race** at the top of the stage.
2. _(Optional)_ Set the **Winners (− / +)** counter if you want to pick more than one winner.
3. Click **Spin the Wheel** / **Start Race**, press **`Space`**, or click directly on the wheel/track.
4. **While racing in 3D**, you can switch camera angles (**Broadcast**, **Follow Lead**, **Aerial Map**, **Finish Cam**), change the **Scenery** world, adjust live **Speed (`0.5×–2×`)**, lower **Quality** if running on an older laptop, or enter full-screen **Theater Mode**!
5. When a winner is announced:
   - Click **Edit message** to change the on-screen note right on the spot (optional).
   - **Keep in Pool & Continue** — Logs the winner and lets them keep playing.
   - **Remove Winner from Pool** — Logs the winner and takes them out of the next draw.
   - **Winner Absent or Wrong Draw?** — Marks the entry as `Absent / Voided` so you keep an honest record while keeping everyone else fair.
   - _(Multi-winner 3D races open the **Final Placements** podium so you can handle all winners together or void/restore any single person.)_

### Step 6: Going Fullscreen / Clean Display Mode

Showing this on a projector, TV, or live stream?

- Click the **top-right emblem button** (or press **`H`**) to hide all buttons and menus for a clean, distraction-free stage display.
- Press **`H`** again anytime to bring the controls back.

### Step 7: Saving & Exporting Results

- **Winners Tab** — Export your official winner list as **Excel (`.xlsx`)** or **CSV**, return any winner back to the pool, or mark a draw void.
- **History Tab** — Click **Save Current Session** to save a full offline backup (all names + all winners). You can view past events, **Restore** them later, re-export spreadsheets, or download/upload **`.json`** backup files to move your event to another computer.

---

## ⌨️ Keyboard Shortcuts

| Key         | What It Does                                                     |
| :---------- | :--------------------------------------------------------------- |
| **`Space`** | Start the draw (Spin the Wheel or start the 3D Race)             |
| **`H`**     | Toggle **Clean Display Mode** (hide or show all menus & buttons) |
| **`F`**     | Toggle **Theater Mode** fullscreen (while in the 3D Race)        |
| **`Esc`**   | Close open popups or exit Theater Mode                           |

---

## 🔓 Open-Source & Technical Disclosure

Because this project is **open source**, here is a clear and honest look at how it works behind the scenes:

### Privacy & Offline Storage

- **No backend database or tracking:** Pro Event Picker runs **100% inside your web browser**. Your participant names, logos, presets, and winner logs are **never uploaded** to any server.
- **Local persistence:** Live settings, rosters, and winners auto-save to `localStorage`. Larger custom presets and archived session histories are stored in **IndexedDB** (with automatic `localStorage` fallback). You can also export/import portable `.json` files anytime.
- **Internet usage & PWA offline mode:** Once loaded once online, the built-in Service Worker (`public/sw.js`) caches the app shell, bundles, and icons so you can reopen and run all draw logic, 3D graphics, and synthesized sound effects **completely offline**. Only optional Google Fonts load from Google's CDN when online (falling back smoothly to system fonts if you're offline).

### Fairness & Randomness

- Winner selection uses the browser's built-in **`crypto.getRandomValues`** (cryptographically strong pseudo-random number generator) so every active entry has an exact, unbiased `1/N` chance of winning.
- In 3D races, the winner(s) are selected fairly at launch using the same cryptographic RNG, and the visual physics/camera choreography smoothly plays out that outcome on screen.

### Tech Stack

> | Layer                  | Technology                                                                                                       |
> | :--------------------- | :--------------------------------------------------------------------------------------------------------------- |
> | **Frontend Framework** | React 19 + TypeScript                                                                                            |
> | **Build Tool**         | Vite 8 + Tailwind CSS v4                                                                                         |
> | **3D Graphics Engine** | Three.js (`WebGLRenderer`, GPU-instanced `InstancedMesh`, curved & straight race engines)                        |
> | **Spreadsheets**       | SheetJS (`xlsx`) for `.xlsx`, `.xls`, and `.csv` import & export                                                 |
> | **Motion & Icons**     | Motion (`motion/react`), Lucide React                                                                            |
> | **Sound Effects**      | Procedural Web Audio API synthesizer (no external audio files)                                                   |
> | **PWA & Offline**      | Web App Manifest (`manifest.webmanifest`), Service Worker (`sw.js`), IndexedDB, `localStorage` & `.json` backups |

### Running It Locally (For Developers & Self-Hosting)

**Requirements:** Node.js `v18.18+` (`v20+` LTS recommended) and `npm` (or `bun`).

```bash
# 1. Clone the repository
git clone https://github.com/jcister/pro-event-picker.git
cd pro-event-picker

# 2. Install dependencies
npm install

# 3. Start the local dev server
npm run dev
```

Then open `http://localhost:3000` in your browser.

```bash
# Build a static production bundle (in ./dist)
npm run build

# Preview the production build locally
npm run preview

# Run TypeScript type checks
npm run lint
```

**Browser Compatibility:** Works best on modern Chrome 100+, Edge 100+, Firefox 100+, and Safari 16+. Responsive on tablets and phones. The 3D Race uses WebGL 2.0 and includes automatic quality/software-WebGL scaling for laptops without a dedicated GPU.

**Deploying to Render:** This repo includes a ready-to-use `render.yaml` static site configuration (`npm install && npm run build`, publishing `./dist`).

### Project Structure

```text
pro-event-picker/
├── index.html                        # Entry HTML, favicon, PWA meta tags & Google Fonts
├── LICENSE                           # MIT Open-Source License
├── render.yaml                       # Static deployment config for Render
├── package.json                      # Dependencies & scripts
├── vite.config.ts                    # Vite + Tailwind v4 config (using import.meta.dirname)
├── public/
│   ├── manifest.webmanifest          # PWA manifest (standalone mode & app icons)
│   ├── sw.js                         # Offline-capable Service Worker
│   ├── favicon-32x32.png             # Browser tab favicon
│   ├── apple-touch-icon.png          # iOS home screen icon (180x180)
│   ├── icon-192.png                  # PWA / Android icon (192x192)
│   ├── icon-512.png                  # PWA splash & maskable icon (512x512)
│   └── logo.png                      # Transparent brand logo for in-app UI & default emblem
└── src/
    ├── main.tsx                      # React entry point & production Service Worker registration
    ├── App.tsx                       # Main stage, state, multi-winner logic & shortcuts
    ├── index.css                     # Theme CSS variables & light/dark styling
    ├── types/raffle.ts               # Core types, 10 stage themes & 8 wheel palettes
    ├── three/
    │   ├── curvedRaceEngine.ts       # Curved 3D engines (Cars, Marbles, Reindeer, Ducks) + scenery
    │   ├── raceEngine.ts             # Base 3D race types, quality & WebGL helpers
    │   └── raceGeometry.ts           # Procedural 3D meshes, terrain & props
    ├── components/
    │   ├── OnboardingModal.tsx       # 2-step first-time Quick Setup wizard
    │   ├── SpinWheelCanvas.tsx       # 2D HTML5 Canvas wheel with physics & live marquee
    │   ├── ReindeerRaceCanvas.tsx    # 3D Race viewport, camera, scenery, speed & Theater Mode HUD
    │   ├── PlacementModal.tsx        # Multi-winner 3D Race podium & rankings modal
    │   ├── WinnerCelebrationModal.tsx# Single-winner modal with inline message edit
    │   ├── ManagementDrawer.tsx      # Entries, Winners, History & 4-tab Customize studio
    │   ├── PresetLibrarySection.tsx  # Custom event presets + .json import/export
    │   ├── TypographyControls.tsx    # Fonts, text size & contrast checker controls
    │   ├── HistoryPanel.tsx          # Offline session archive, inspect, restore & backups
    │   ├── SpreadsheetImportModal.tsx# Excel/CSV column preview & duplicate checker
    │   ├── AmbientSnowCanvas.tsx     # Sparkles / Snow / Petals ambient particle layer
    │   └── ConfettiCanvas.tsx        # Theme-matched confetti burst
    └── utils/
        ├── audio.ts                  # Procedural Web Audio API sound effects
        ├── fonts.ts                  # Dynamic Google Font loader & font presets
        ├── occasions.ts              # 6 Quick Occasion templates, labels & contrast helpers
        ├── offlineDb.ts              # IndexedDB storage & .json preset/history I/O
        ├── sampleIcons.ts            # Built-in universal & seasonal SVG icons
        ├── spreadsheet.ts            # Excel/CSV parsing, duplicate checks & export
        └── storage.ts                # localStorage helpers, message rephrasing & crypto RNG
```

---

## 🤝 Contributing

Found a bug, have a fun idea for a new 3D race or quiz feature, or want to add a theme? Contributions are always welcome!

5. Fork this repository: `https://github.com/jcister/pro-event-picker`
6. Create a new branch: `git checkout -b feature/my-awesome-idea`
7. Make your changes and commit: `git commit -m "Add my awesome idea"`
8. Push and open a Pull Request!

---

## Author & AI Assistance Disclosure

**Author & Maintainer:** **Joshua M. Cister**  
_College of Computer Studies (CCS) Faculty — University of the Immaculate Conception (UIC), Davao City, Philippines & Software Developer_  
Repository: [https://github.com/jcister/pro-event-picker](https://github.com/jcister/pro-event-picker)

**AI Development Disclosure:**  
This open-source project was designed, iterated, and developed with the assistance of **Google AI Studio** for rapid prototyping, UI/UX refinement, Three.js 3D scene engineering, and TypeScript/React code generation under the author's direction and review.

---

## License

Released under the **[MIT License](./LICENSE)** — free to use, share, tweak, and remix for your classes, parties, streams, charities, and organizations. Enjoy the draw! 🎊
