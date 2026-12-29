# Pro Event Picker

[![License: MIT](https://img.shields.io/badge/License-MIT-gold.svg)](./LICENSE)
[![Built with React + Three.js](https://img.shields.io/badge/Stack-React%20%7C%20TypeScript%20%7C%20Three.js-8C1D40.svg)](#tech-stack)
[![Assisted by Google AI Studio](https://img.shields.io/badge/Built%20with-Google%20AI%20Studio-4285F4.svg)](#author--ai-assistance-disclosure)

> **Open-Source Author & AI Disclosure:** Created by **Joshua M. Cister** _(CCS Faculty, University of the Immaculate Conception – Davao & Software Developer)_ · Designed and developed with the assistance of **Google AI Studio** · Released under the [MIT License](./LICENSE).

An auditorium-grade, universal raffle draw and winner picker web application featuring a physics-driven **Spin the Wheel** and a real-time **Three.js 3D Broadcast Race** (3D Reindeer, 3D Rubber Ducks, and 3D Starlight Cruisers), complete with reusable event presets and offline session history. **Built for any occasion—not just holidays**—use it for corporate town halls, community meetups, team-building events, fundraisers, birthdays, weddings, conferences, live streams, and seasonal celebrations alike.

---

## What This Platform Is All About

**Pro Event Picker** is designed to turn ordinary name draws into engaging, broadcast-quality live stage experiences—whether displayed on a laptop or projected onto a massive auditorium LED screen.

Built originally for institutional gatherings and expanded into a fully universal platform, it gives event organizers complete control over branding, reusable presets, themes, participant rosters, fairness guarantees, winner logs, and archived session history—all running 100% locally in the browser with zero external database dependencies.

---

## Key Features

### Dual Interactive Draw Modes

1. **Physics-Based Spin the Wheel**
   - Smooth viscous-drag deceleration with critically damped spring physics on the 12 o'clock clapper pointer.
   - Supports small rosters up to 350+ entries with automatic typography scaling, segment spotlighting, and an **enlarged LED-readable live name marquee** directly beneath the wheel.
   - Custom wheel segment color palettes and per-participant swatch overrides.
2. **Three.js 3D Broadcast Race**
   - Every active participant races simultaneously using GPU-instanced 3D models (`THREE.InstancedMesh`).
   - Three selectable 3D worlds & characters:
     - **3D Reindeer** — Snowy alpine village with timber chalets, glowing windows, street lamps, evergreen hills, and a landmark clock tower.
     - **3D Rubber Ducks** — Animated flowing river canal with stone embankment walls, water wakes, and riverside cottages.
     - **3D Starlight** — Formal dark starlight boulevard with illuminated arches and sweeping cruisers.
   - Automatic broadcast director camera with manual angle switching (**Broadcast**, **Follow Lead**, **Aerial Map**, **Finish Cam**), floating Top 5 3D-projected leader tags, and a live full-crowd minimap.

### Fairness & Roster Management

- **Cryptographically Uniform Odds**: Uses `crypto.getRandomValues` so every active entry has an exact `1/N` probability of winning.
- **Excel & CSV Auto-Import**: Upload `.xlsx`, `.xls`, or `.csv` files; Row 1 headers (such as `Name` and `Department` / `Team`) are automatically detected and previewed before importing. Department/team is completely optional.
- **Duplicate Name Safeguards**: Automatically flags duplicates both inside uploaded spreadsheets and against the active roster, with one-click duplicate skipping or manual inspection.
- **Manual Entry, Bulk Paste & Template**: Add single entries, paste tab/comma-separated lists, or download a pre-formatted Excel template.
- **Winner Verification & Log**: Keep winners in the pool, remove winners manually, mark absent/wrong draws as void, return past winners to the pool anytime, and export the Winners Log to **Excel (`.xlsx`)** or **CSV**.

### Smart Celebration Messages

- **Automatic No-Department Rephrasing**: If a drawn participant has no department or team (blank or placeholder values such as `N/A`, `None`, `-`, or `General Pool`), the app automatically hides the department subtitle and rephrases the Winner Celebration Message naturally without mentioning a department or team.
- **Dual Editable Templates & Live Previews**: Edit both the standard template (`{name}`, `{department}`) and the no-department template (`{name}`) under **Customize → Message**, with a one-click **Auto-rephrase** sync and side-by-side live previews.
- **Inline Editing on Stage**: Edit any drawn winner's celebration message directly inside the Winner Celebration Modal; edits automatically sync to the Winners Log and spreadsheet exports.

### Reusable Event Presets & Offline Session History

- **Custom Event Presets Library**: Save your current event setup (titles, tagline, celebration messages, stage theme, wheel palette, ambient effect, 3D race style, and optionally your current logo/icon) as a named reusable preset stored offline in IndexedDB. Load, update/overwrite, delete, or export/import presets as portable **`.json`** files without affecting your participant roster.
- **Offline Raffle Session History (`History` Tab)**: Archive complete snapshots of your active participants and recorded winners at any time. Inspect past session stats and winner lists, restore an archived session for multi-day events, re-export Excel/CSV reports from past draws, and export/import full **`.json`** history backups to move between laptops offline.

### Universal Customization & Stage Controls

- **Branding**: Edit the golden script header, main stage headline, subtitle, winner modal greeting, and footer tagline live.
- **Emblems & Square Logo Upload**: Choose from 8 built-in universal/holiday icons (Gala Star Crest, Cute Santa, Reindeer, Snowflake, Gift Box, Golden Trophy, Academic Laurel, Celebration Burst) or upload any custom square (`1:1`) logo with built-in aspect check and center-crop helper.
- **Themes & Gradients**: Switch between 6 curated stage themes or pick custom Stage Glow, Backdrop, and Accent colors.
- **Stage Atmosphere & Audio**: Toggle **Sparkles**, **Snow**, **Petals**, or **Off**; synthesized Web Audio ticks, sleigh bells, launch whooshes, and celebration fanfare + theme-matched confetti burst above the Winner Modal.
- **Clean LED Projection Mode**: Click the top-right floating emblem (or press `H`) to hide all buttons, navigation, and management drawers for a clean stage display.

---

## Tech Stack

| Layer                   | Technology                                                                                                                                                                                         |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Framework**           | React 19 + TypeScript                                                                                                                                                                              |
| **Build Tool**          | Vite 8                                                                                                                                                                                             |
| **Styling**             | Tailwind CSS v4                                                                                                                                                                                    |
| **3D Engine**           | Three.js (`WebGLRenderer`, `InstancedMesh`, `RoomEnvironment`)                                                                                                                                     |
| **Spreadsheets**        | SheetJS (`xlsx`) for `.xlsx`, `.xls`, and `.csv` parsing & export                                                                                                                                  |
| **Animations & Icons**  | Motion (`motion/react`), Lucide React                                                                                                                                                              |
| **Audio**               | Procedural Web Audio API synthesizer (zero external audio files)                                                                                                                                   |
| **Offline Persistence** | Browser **IndexedDB** (custom presets & session history archives with automatic `localStorage` fallback), **`localStorage`** (live state auto-save), and portable **`.json`** backup export/import |

---

## Specs & Compatibility

### Development / Local Host Requirements

- **Node.js**: `v18.18+` or `v20+` LTS recommended
- **Package Manager**: `npm` (comes with Node.js) or `bun`
- **Disk Space**: ~150 MB (including `node_modules`)

### Browser & Device Compatibility

| Platform                              | Compatibility                            | Notes                                                                                                                       |
| :------------------------------------ | :--------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| **Desktop (Windows / macOS / Linux)** | Full Support                             | Chrome 100+, Edge 100+, Firefox 100+, Safari 16+                                                                            |
| **Tablets & Mobile**                  | Supported                                | Responsive layout; touch-friendly canvas draw trigger                                                                       |
| **External Projectors / LED Walls**   | Optimized                                | Built-in Fullscreen toggle + Clean LED Projection Mode (`H`)                                                                |
| **Graphics / 3D Race**                | WebGL 2.0 (with Software WebGL fallback) | Hardware GPU recommended for 60fps 3D shadow maps; automatically adapts pixel ratio and shadows on software/low-GPU devices |
| **Offline Storage**                   | IndexedDB + `localStorage`               | Stores large rosters, multiple session archives, and custom logos offline with portable `.json` export/import               |

> **Offline Event Tip**: Once loaded or built locally, all core raffle logic, 3D geometries, textures, sound effects, presets, and history archives run 100% offline in the browser (only Google Fonts load from CDN if online, falling back gracefully to system serif/sans fonts offline).

---

## Local Setup & Installation

### 1. Clone the Repository

```bash
git clone https://github.com/jcister/pro-event-picker.git
cd pro-event-picker
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Run Locally (Development Mode)

```bash
npm run dev
```

Open your browser and visit `http://localhost:3000`.

### 4. Build for Production (Optional)

To bundle a fast static build for hosting or offline event laptops:

```bash
npm run build
npm run preview
```

### 5. Type-Check / Lint

```bash
npm run lint
```

---

## How to Use

### Step 1: Load Your Participants

1. Open the **Entries** tab in the right-hand panel (comes pre-loaded with 5 sample entries so you can test right away).
2. Click **Import Excel / CSV** to upload your own roster (`.xlsx`, `.xls`, or `.csv`).
   - Make sure Row 1 contains headers like `Name` and `Group / Team` (or click **Template** to download a sample sheet). Group/team is optional and can be left blank.
   - Confirm the detected columns and review any flagged duplicate names before clicking **Import**.
3. Use **Add Entry** or **Bulk Paste** for last-minute additions, or click the color dot beside any participant to customize their wheel/racer color.

### Step 2: Customize Branding, Presets & Theme

1. Open the **Customize** tab:
   - **Branding**:
     - Use **Event Presets** to click **Save Current** and save your active setup as a reusable preset (optionally bundling your logo), or **Import / Backup** presets as `.json` files.
     - Update the top script title, main headline, subtitle, winner modal greeting, footer tagline, and wheel center emblem (pick a preset icon or upload a `1:1` square logo).
   - **Theme**: Pick a stage color theme or enable **Custom Gradient & Accent**, choose the ambient particle effect (**Sparkles**, **Snow**, **Petals**, **Off**), select your **3D Race Character & World**, and choose a **Wheel Segment Palette**.
   - **Message**: Customize both the standard winner celebration message (`{name}`, `{department}`) and the **When No Group / Team** rephrased message (`{name}`), verify both in **Live Preview**, adjust spin/race duration sliders, and test the fanfare volume.

### Step 3: Run the Draw on Stage

1. Choose **Spin the Wheel** or **3D Race** above the stage.
2. When projecting to an audience, click the **top-right floating emblem** (or press `H`) to hide all control panels and buttons, and optionally click the fullscreen icon.
3. Launch a draw by clicking **Spin the Wheel** / **Start Race**, pressing `Space`, or clicking directly on the wheel/3D track.
4. On the winner celebration modal, you can optionally click **Edit message** to customize the displayed message on the spot, then choose:
   - **Keep in Pool & Continue** — Logs the winner and keeps them eligible for future prizes.
   - **Remove Winner from Pool** — Logs the winner and removes them from subsequent draws.
   - **Winner Absent or Wrong Draw?** — Marks the record as `Absent / Voided` in the log while keeping them in the pool.

### Step 4: Export Winners & Archive Session History

- **Winners Tab**: Return any winner to the pool, toggle void/absent status, click **Export Excel** / **Export CSV** for the official winners spreadsheet, or click **Save to History** to archive the draw.
- **History Tab**: Click **Save Current Session** to store a full offline snapshot (participants + winners). From any saved session you can **Inspect** details, **Restore Session** to resume a multi-day draw, export **Excel / CSV** winner reports, or **Backup / Import** full **`.json`** archives across devices.

---

## Keyboard Shortcuts

| Shortcut | Action                                                                 |
| :------- | :--------------------------------------------------------------------- |
| `Space`  | Launch the active draw (Spin Wheel or Start 3D Race)                   |
| `H`      | Toggle Clean LED Projection Mode (show/hide all controls & side panel) |

---

## Project Structure

```text
pro-event-picker/
├── index.html                        # Entry HTML & Google Fonts
├── LICENSE                           # MIT Open-Source License
├── package.json                      # Dependencies & npm scripts
├── vite.config.ts                    # Vite + Tailwind v4 configuration
└── src/
    ├── App.tsx                       # Main stage, state, offline presets/history wiring & shortcuts
    ├── index.css                     # Dynamic CSS theme variables & styling
    ├── types/raffle.ts               # Core types, stage themes, palettes, UIC preset & sample roster
    ├── three/
    │   ├── raceGeometry.ts           # Procedural 3D village, terrain, arches & racer meshes
    │   └── raceEngine.ts             # Three.js WebGL broadcast camera, physics & minimap loop
    ├── components/
    │   ├── SpinWheelCanvas.tsx       # 2D HTML5 Canvas wheel with physics & LED marquee
    │   ├── ReindeerRaceCanvas.tsx    # 3D Broadcast Race viewport, leader tags & minimap HUD
    │   ├── ManagementDrawer.tsx      # Entries, Winners Log, History & 3-tab Customize studio
    │   ├── PresetLibrarySection.tsx  # Built-in & custom event presets + .json import/export
    │   ├── HistoryPanel.tsx          # Offline session archive, inspection, restore & backups
    │   ├── SpreadsheetImportModal.tsx# Row-1 header detection & duplicate checker modal
    │   ├── WinnerCelebrationModal.tsx# Dynamic winner modal with inline message edit & pool actions
    │   ├── AmbientSnowCanvas.tsx     # Ambient Sparkles / Snow / Petals particle layer
    │   └── ConfettiCanvas.tsx        # Theme-matched burst & cascading confetti layer
    └── utils/
        ├── audio.ts                  # Procedural Web Audio API sound effects
        ├── offlineDb.ts              # IndexedDB + fallback storage & .json preset/history I/O
        ├── sampleIcons.ts            # Built-in universal & seasonal SVG emblems
        ├── spreadsheet.ts            # Excel/CSV parsing, duplicate analysis & export
        └── storage.ts                # localStorage persistence, smart message rephrasing & RNG
```

---

## Contributing

Contributions, feature ideas, custom 3D racer themes, and bug fixes are welcome!

1. Fork the repository (`https://github.com/jcister/pro-event-picker`)
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m "Add your feature"`)
4. Push to your branch and open a Pull Request

---

## Author & AI Assistance Disclosure

**Author & Maintainer:** **Joshua M. Cister**  
_College of Computer Studies (CCS) Faculty — University of the Immaculate Conception (UIC), Davao City, Philippines & Software Developer_  
Repository: [`https://github.com/jcister/pro-event-picker.git`](https://github.com/jcister/pro-event-picker.git)

**AI Development Disclosure:**  
This application was designed, iterated, and built with the assistance of **Google AI Studio** for rapid prototyping, UI/UX refinement, Three.js 3D procedural scene engineering, and TypeScript/React code generation under the author's direction and specifications.

---

## License

This project is open source and licensed under the **[MIT License](./LICENSE)** — feel free to use, modify, and adapt it for your own events, schools, or organizations with attribution.
