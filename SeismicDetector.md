# PLANNING.md — QuakeSense IoT Website Blueprint

> **Goal:** Build a modern, interactive, responsive web prototype for **QuakeSense IoT** (a dual-sensor smart seismic detector & early warning system) designed for **6 team members** to showcase live. Every simulation, chart, 3D model, and alarm must run smoothly right inside the browser with zero broken external assets.

---

## 1. Website Overview & Core Concept

- **Product Name:** **QuakeSense IoT** *(Smart Seismic Detection & Early Warning System)*
- **Core Idea:** A compact, low-cost IoT seismic node using dual sensors (**MPU6050** 3-axis accelerometer + **SW-420** vibration switch) to distinguish real earthquakes (`0.5–10 Hz` sustained waves) from everyday noise (footsteps, slamming doors, trucks) and trigger instant multi-channel warnings.
- **Website Style:** Dark command-center aesthetic with crisp typography, glowing status indicators, smooth micro-interactions, and high legibility on projectors, laptops, tablets, and phones.
- **Navigation Structure:** Persistent sticky top navigation bar with **6 dedicated views/pages** (one per team member), plus a subtle live status pill (`NORMAL` / `ADVISORY` / `CRITICAL`) synced across the entire site.

---

## 2. Tech Stack & Folder Structure

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Core** | HTML5 + CSS3 + Vanilla JS (ES Modules) | Fast, lightweight, easy to host or embed anywhere |
| **3D Product Model** | **Three.js** + `OrbitControls` (CDN) | Smooth 360° rotatable procedural 3D hardware model with no external `.glb` dependencies |
| **Charts & Seismograph** | **HTML5 Canvas** or **Chart.js** (CDN) | Smooth 60 FPS scrolling X/Y/Z waveform & live Hz frequency spectrum |
| **Earthquake Alarm** | **Web Audio API** | Synthesized siren tone directly in browser (no external `.mp3` files needed) |
| **Icons & Fonts** | **Lucide Icons** + `Inter` & `JetBrains Mono` (Google Fonts) | Sharp UI icons + monospace font for sensor readouts (`Hz`, `g`, JSON) |

```text
quakesense-iot/
├── PLANNING.md              # This website blueprint
├── index.html               # App shell, sticky navbar, alert overlay, and 6 page sections
├── styles/
│   ├── main.css             # Design tokens, layout grid, cards, tables, responsive rules
│   └── animations.css       # Pulsing LEDs, alarm strobe border, smooth page transitions
└── js/
    ├── app.js               # Navigation/tab router, shared alert state, UI helpers
    ├── scene3d.js           # Three.js rotatable 3D device, exploded view, X-ray, hotspots
    ├── dashboard.js         # Live X/Y/Z seismograph, Hz spectrum, threshold slider, event log
    ├── alarm.js             # Web Audio siren, mute/reset controls, notification toast, safety guide
    └── workflow.js          # Interactive 5-stage pipeline & false-alarm logic explorer
```

---

## 3. Visual Design System

### Color Tokens
- **Primary Background:** `#0B0F19` (deep slate navy)
- **Card / Surface Background:** `#131B2E`
- **Card Border:** `1px solid #24304A`
- **Text Primary:** `#F1F5F9` | **Text Muted:** `#94A3B8`
- **Brand / Safe Accent:** `#06B6D4` (cyan) & `#10B981` (emerald green)
- **Warning / Advisory (P-Wave):** `#F59E0B` (amber)
- **Critical Alarm / Earthquake (S-Wave):** `#EF4444` (signal red)

### Typography & UI Rules
- **Headings & Body:** `Inter`
- **Numeric Telemetry, Timestamps, JSON:** `JetBrains Mono`
- **State Clarity:** Always pair status colors with both an **icon** and a **text label** (`NORMAL`, `FILTERED`, `ADVISORY`, `CRITICAL`).
- **Responsive Breakpoints:** Works cleanly on widescreen desktop (`1920px`), laptop (`1366px`), tablet (`768px`), and mobile (`375px`).

---

## 4. Detailed Page-by-Page Plan (6 Parts for 6 Members)

### Part 1 — Home & Problem Statement *(Member 1)*
- **Hero Section:**
  - Bold headline: `QuakeSense IoT — Seconds Matter When the Ground Moves`
  - Short subtitle explaining the smart early-warning node concept
  - Live system badge: `● MONITORING ACTIVE` (changes color dynamically if alarm is active)
  - Two action buttons: `Explore 3D Model` (jumps to Part 3) & `Open Live Dashboard` (jumps to Part 5)
- **Quick Spec KPI Row (4 Cards):**
  - `< 2s` Local Alert Response *(target)*
  - `0.5–10 Hz` Seismic Filter Band
  - `Dual-Sensor` Verification
  - `24/7` Real-Time Logging
- **Problem Statement Section:**
  - Short context intro about tremors affecting high-rise buildings, hostels, schools, and homes where people only find out *after* shaking begins.
  - 3 Problem Cards:
    1. *High Cost of Traditional Stations* — regional seismographs are expensive and not built for individual rooms/buildings.
    2. *Delayed Room-Level Warnings* — occupants rely on slow manual updates or social media.
    3. *False Alarms & Unnecessary Panic* — simple vibration detectors react to footsteps, slamming doors, or heavy traffic.
- **Footer Navigation Prompt:** `Next: Proposed Solution →`

### Part 2 — Proposed Solution & Target Users *(Member 2)*
- **Solution Overview Banner:** Clear explanation of how QuakeSense IoT combines low-cost sensors, smart frequency filtering, wireless alerts, and battery backup in one compact unit.
- **Comparison Table:** 3 columns comparing **Traditional Seismic Stations** vs. **Basic Vibration Alarm** vs. **QuakeSense IoT** across Cost, Building-Level Alerts, False-Alarm Filtering, Real-Time Dashboard, and Offline Backup.
- **Core Feature Cards (4 Cards):**
  1. *Dual-Sensor False-Alarm Filtering* (MPU6050 + SW-420)
  2. *Tiered P-Wave / S-Wave Alerts* (Amber warning → Red evacuation siren)
  3. *Battery Backup & Offline Siren* (works even if power or Wi-Fi drops)
  4. *Automated Smart-Safety Relays* (concept: gas valve shutoff, magnetic exit unlock)
- **Target Users Grid (4 Persona Cards):** Schools & Universities, High-Rise Apartments & Homes, Hospitals & Clinics, Facility & Emergency Teams.
- **Ideal Placement Guide:** Compact visual card showing where to mount the device (load-bearing wall/floor anchor, away from doors and AC units).

### Part 3 — Interactive 3D Product Model & Hardware *(Member 3)*
- **3D Rotatable Viewport (Three.js + `OrbitControls`):**
  - Smooth drag-to-rotate (360°), scroll/pinch zoom, gentle damping, soft studio lighting.
  - **Toolbar Controls:**
    - `Auto-Rotate` toggle
    - `Exploded View` toggle/slider (smoothly separates top lid, OLED, PCB/ESP32, sensors, buzzer, battery, and base plate)
    - `X-Ray / Cutaway` toggle (makes outer shell semi-transparent to view internal electronics)
    - `Reset View` button
- **Procedural 3D Internal Components:**
  1. Matte-slate rugged enclosure with wall-mount tabs & rubber feet
  2. Smoked translucent top cover with **glowing status LED ring** (mirrors live dashboard state: Green / Amber / Red)
  3. **0.96" OLED Display** canvas texture showing `Hz`, `G-Force`, and Wi-Fi status
  4. **ESP32 DevKit Board** (with metallic RF shield & pin headers)
  5. **MPU6050 3-Axis Accelerometer/Gyroscope** (blue sensor PCB mounted flat)
  6. **SW-420 Vibration Sensor** (secondary verification module)
  7. **Piezo Buzzer / Siren** (cylindrical black housing with grille)
  8. **18650 Li-ion Battery + TP4056 Charger**
  9. **Wi-Fi Antenna** stub
- **Clickable 3D Hotspots (1–7):** Clicking any numbered pin smoothly focuses the camera and opens a sleek info panel showing **Component Name, Role, Key Specs, and Why It's Used**.
- **Hardware Specification / BOM Table:** Clean table below the viewport listing each component, function, interface/voltage, and estimated prototype cost (RM).

### Part 4 — Connectivity & System Workflow *(Member 4)*
- **Connectivity Architecture Cards (3 Options):**
  - *Primary:* **Wi-Fi (2.4 GHz)** → MQTT / WebSocket to cloud dashboard
  - *Local / Setup:* **Bluetooth (BLE)** for phone config & nearby alerts
  - *Scalable Concept:* **LoRa Mesh** for multi-building or weak-Wi-Fi environments
- **Interactive 5-Stage System Workflow Pipeline:**
  - Clickable horizontal flow: `1. Detect` → `2. Filter & Process` → `3. Transmit` → `4. Analyze & Classify` → `5. Alert & Act`
  - Clicking a step highlights it and updates a detail drawer showing: what happens, hardware/protocol used, latency, and a sample live JSON telemetry packet (`{ "device_id", "accel_x/y/z", "freq_hz", "duration_s", "status" }`).
- **False-Alarm Decision Flowchart:** Clean visual branching diagram comparing:
  - *Footstep / Door Slam* (`short spike < 1s` or `> 15 Hz`) → **Ignored / Logged as Noise**
  - *Real Earthquake Wave* (`sustained > 2s` & `0.5–10 Hz`) → **Triggers Tiered Alert**

### Part 5 — Interactive Frequency Dashboard & Alarm System *(Member 5)*
- **Top Live Telemetry KPI Cards (4 Readouts):**
  - `Peak Acceleration (g)`
  - `Dominant Frequency (Hz)`
  - `Simulated Intensity (MMI)`
  - `System Status` (`NORMAL` / `NOISE FILTERED` / `AMBER ADVISORY` / `CRITICAL QUAKE`)
- **Scenario Simulator Controls (One-Click Demo Buttons):**
  - `Calm / Baseline` — gentle ambient vibration (`~0.01 g`)
  - `Footstep / Truck (False Alarm)` — sharp brief spike (`> 15 Hz`, `< 1s`) that stays **FILTERED / SAFE**
  - `Minor Tremor (P-Wave)` — moderate steady wave (`1.5–3 Hz`) triggering **AMBER ADVISORY**
  - `Major Earthquake (S-Wave)` — sustained multi-axis shaking (`4–8 Hz`) triggering **RED ALARM**
- **Interactive Visualizations:**
  1. **Real-Time 3-Axis Seismograph Waveform** (scrolling X, Y, Z lines on Canvas/Chart.js)
  2. **Frequency Spectrum Visualizer (Hz)** (live bar graph clearly highlighting the `0.5–10 Hz` seismic danger band vs. high-frequency noise)
  3. **Alarm Threshold Sensitivity Slider** (lets users drag the trigger threshold up/down and watch the alarm respond live)
- **Earthquake Alarm System:**
  - **Synthesized Web Audio Siren:** Triggers only on user-initiated quake simulation or manual `Test Alarm` button.
  - **Prominent Controls:** `Mute / Unmute Sound` toggle + `Reset / Silence Alarm` button.
  - **Visual Alert Overlay / Flashing Border:** Red pulsing banner with **"DROP, COVER, AND HOLD ON"** action steps.
  - **Simulated Mobile / Telegram Alert Preview:** Pop-up notification card showing location, timestamp, peak Hz/g, and `"I'm Safe"` button.
  - **Live Event & Smart Action Log Table:** Appends each triggered event with Time, Event Type, Peak Hz, Peak g, and Automated Action (*e.g., Siren Activated, Gas Valve Relay Simulated OFF, Alert Sent*).
- **Clear Label:** Badge reading `Simulated Prototype Telemetry` so viewers know data is generated for demo purposes.

### Part 6 — Expected Output, Benefits, Future Scope & Team *(Member 6)*
- **Expected Outputs Grid (5 Cards):** Audible & Visual Local Alarm, Real-Time Web Telemetry, Mobile/Telegram Push Notifications, Historical Event Logs, Smart-Relay Safety Triggers.
- **Key Benefits Section (4 Cards):**
  1. *Faster Early Response* — instant automated warning before shaking escalates
  2. *Affordable & Scalable* — low-cost nodes suitable for every floor or building
  3. *Fewer False Alarms* — dual-sensor + frequency filtering prevents unnecessary panic
  4. *Actionable Safety Insights* — event logging and emergency checklist built in
- **Future Enhancements Roadmap:** TinyML / AI tremor classification, solar panel charging module, multi-node campus triangulation map, public meteorological API integration.
- **Team Section (6 Member Cards):** Editable cards for **Member 1–6** showing Name, Photo/Avatar, Website Section Owned, and Role.

---

## 5. Build Sequence (Step-by-Step)

1. **Step 1 — Layout & Theme (`index.html`, `styles/main.css`, `styles/animations.css`):** Set up dark command-center tokens, sticky 6-item navbar, responsive grid, and page switching.
2. **Step 2 — Static Sections (Parts 1, 2, 6):** Build Hero, Problem cards, Comparison table, Target Users, Placement card, Outputs, Benefits, Roadmap, and Team cards.
3. **Step 3 — Interactive 3D Model (`js/scene3d.js`):** Build procedural QuakeSense hardware in Three.js with `OrbitControls`, live LED ring, OLED canvas texture, Exploded View slider, X-Ray toggle, and clickable hotspots.
4. **Step 4 — Workflow Explorer (`js/workflow.js`):** Implement clickable 5-stage pipeline with dynamic detail panel, JSON packet preview, and false-alarm decision flowchart.
5. **Step 5 — Live Dashboard & Alarm (`js/dashboard.js`, `js/alarm.js`):** Build scrolling 3-axis waveform, Hz spectrum bar chart, threshold slider, 4 scenario buttons, Web Audio siren (with mute/reset), alert banner, mobile notification preview, and live event log table.
6. **Step 6 — Polish & Sync:** Sync the **3D model's LED ring** and the **navbar status pill** with the live dashboard state, verify smooth animations, and test mobile responsiveness and audio controls.

---

## 6. Key Implementation Rules

- **Zero broken dependencies:** Use procedural Three.js geometry, Canvas/Chart.js visuals, and Web Audio API synthesis (no missing `.glb`, `.mp3`, or image files).
- **Audio safety:** Never auto-play alarm sound on initial page load; only trigger after a user clicks a simulation or test button.
- **Shared global state:** Triggering `Major Earthquake` on Part 5 should also update the live status badge in the navbar and turn the 3D device's LED ring red when viewing Part 3.
- **Performance:** Keep lighting/shadows lightweight in Three.js and cap waveform history points so the site stays smooth on any student laptop.
- **Clean deployment:** Ready to run locally by opening `index.html` or serving via static host (GitHub Pages / Vercel / Netlify) or embedding inside an iframe.