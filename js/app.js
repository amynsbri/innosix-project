/* ============================================================================
   INNOSIX — QuakeSense IoT Interaction & Choreography Engine
   Lenis smooth scrolling + GSAP ScrollTrigger + Split Text + Two-Faces wipe
   + SVG #routePath animation + Tabbed Lab + Theme Toggle + Footer Clock/Glow
   ============================================================================ */

(function () {
  const ROUTE_STAGES = [
    {
      num: 'Stage 01 · Dual Sensors',
      title: 'Detect Ground Motion',
      desc: 'MPU6050 tracks 3-axis acceleration at 100 Hz while the SW-420 switch acts as a secondary hardware gate.',
      chip1: 'MPU6050 + SW-420',
      chip2: 'Latency: ~10 ms',
      json: { device_id: 'QS-01', accel_z: 0.012, freq_hz: 0.4, status: 'NORMAL' },
    },
    {
      num: 'Stage 02 · Signal Conditioning',
      title: 'Filter Daily Noise',
      desc: 'ESP32 keeps sustained energy inside 0.5–10 Hz and rejects brief footsteps, doors, and truck spikes.',
      chip1: 'Band-Pass: 0.5–10 Hz',
      chip2: 'Duration > 2s',
      json: { device_id: 'QS-01', peak_hz: 17.8, duration_s: 0.3, gate: 'REJECTED' },
    },
    {
      num: 'Stage 03 · Wireless Link',
      title: 'Transmit Telemetry',
      desc: 'Streams compact JSON packets over Wi-Fi, with BLE for local setup and LoRa mesh planned for campus scale.',
      chip1: 'Wi-Fi / MQTT / BLE',
      chip2: 'Local-first edge',
      json: { device_id: 'QS-01', link: 'WIFI_2.4G', rssi_dbm: -58, mode: 'LIVE' },
    },
    {
      num: 'Stage 04 · Edge Classification',
      title: 'Classify Wave Type',
      desc: 'Compares peak acceleration against the adjustable threshold to separate P-wave advisories from S-wave quakes.',
      chip1: 'Advisory vs Critical',
      chip2: 'Threshold tuned',
      json: { device_id: 'QS-01', accel_g: 0.16, freq_hz: 2.6, status: 'ADVISORY' },
    },
    {
      num: 'Stage 05 · Response',
      title: 'Sound Alert & Notify',
      desc: 'Fires the offline piezo siren and RGB status ring immediately while sending push alerts and relay signals.',
      chip1: 'Piezo + Push Alert',
      chip2: 'Offline ready (< 2s)',
      json: { device_id: 'QS-01', siren: 'ON', gas_relay: 'OFF', status: 'CRITICAL' },
    },
  ];

  function splitHeadlineWords() {
    document.querySelectorAll('[data-split]').forEach((el) => {
      const text = el.textContent.trim();
      if (!text) return;
      el.innerHTML = text
        .split(/\s+/)
        .map((word) => `<span class="split-word"><i>${word}</i></span>`)
        .join(' ');
    });
  }

  function initThemeToggle() {
    const btn = document.getElementById('themeToggle');
    const saved = localStorage.getItem('innosix-theme');
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
    }

    btn?.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('innosix-theme', next);
      window.dispatchEvent(new CustomEvent('quakesense:theme', { detail: { theme: next } }));
    });
  }

  function initHeaderAndNav() {
    const header = document.getElementById('siteHeader');
    const menuBtn = document.getElementById('menuBtn');
    const mobileMenu = document.getElementById('mobileMenu');
    const navLinks = Array.from(document.querySelectorAll('.nav__link[data-nav]'));
    const sections = ['overview', 'contrast', 'signal', 'hardware', 'lab']
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    const onScroll = () => {
      header?.classList.toggle('is-scrolled', window.scrollY > 36);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    menuBtn?.addEventListener('click', () => {
      const open = mobileMenu.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    mobileMenu?.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        mobileMenu.classList.remove('is-open');
        menuBtn?.setAttribute('aria-expanded', 'false');
      });
    });

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          const hit = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (!hit) return;
          navLinks.forEach((l) => l.classList.toggle('is-active', l.dataset.nav === hit.target.id));
        },
        { rootMargin: '-25% 0px -55% 0px', threshold: [0.05, 0.25, 0.5] }
      );
      sections.forEach((s) => io.observe(s));
    }
  }

  function initRouteNodes() {
    const nodes = Array.from(document.querySelectorAll('.route-node'));
    const numEl = document.getElementById('routeStageNum');
    const titleEl = document.getElementById('routeStageTitle');
    const descEl = document.getElementById('routeStageDesc');
    const chip1El = document.getElementById('routeStageChip1');
    const chip2El = document.getElementById('routeStageChip2');
    const jsonEl = document.getElementById('routeJsonBox');

    function selectRoute(idx) {
      const s = ROUTE_STAGES[idx] || ROUTE_STAGES[0];
      nodes.forEach((n) => n.classList.toggle('is-active', Number(n.dataset.route) === idx));
      if (numEl) numEl.textContent = s.num;
      if (titleEl) titleEl.textContent = s.title;
      if (descEl) descEl.textContent = s.desc;
      if (chip1El) chip1El.textContent = s.chip1;
      if (chip2El) chip2El.textContent = s.chip2;
      if (jsonEl) jsonEl.textContent = JSON.stringify(s.json, null, 2);
    }

    nodes.forEach((n) => {
      n.addEventListener('click', () => selectRoute(Number(n.dataset.route)));
    });
    selectRoute(0);

    return { selectRoute };
  }

  function initTwoFacesControls() {
    const quakeLayer = document.getElementById('faceQuakeLayer');
    const divider = document.getElementById('facesDivider');
    const tagNoise = document.getElementById('tagNoise');
    const tagQuake = document.getElementById('tagQuake');
    const buttons = Array.from(document.querySelectorAll('.faces-toggle button'));

    function setReveal(pct) {
      const clamped = Math.max(0, Math.min(100, pct));
      const leftInset = 100 - clamped;
      if (quakeLayer) quakeLayer.style.clipPath = `inset(0 0 0 ${leftInset}%)`;
      if (divider) divider.style.left = `${leftInset}%`;
      if (tagNoise) tagNoise.style.opacity = String(1 - (clamped / 100) * 0.55);
      if (tagQuake) tagQuake.style.opacity = String(0.35 + (clamped / 100) * 0.65);
    }

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const isQuake = btn.dataset.face === 'quake';
        buttons.forEach((b) => b.classList.toggle('is-on', b === btn));
        if (window.gsap) {
          const proxy = { v: isQuake ? 0 : 100 };
          window.gsap.to(proxy, {
            v: isQuake ? 100 : 0,
            duration: 0.75,
            ease: 'power3.inOut',
            onUpdate: () => setReveal(proxy.v),
          });
        } else {
          setReveal(isQuake ? 100 : 0);
        }
      });
    });

    setReveal(0);
    return { setReveal };
  }

  function initLabTabs() {
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
    const panes = Array.from(document.querySelectorAll('[role="tabpanel"]'));
    const axisToggles = document.getElementById('axisToggles');

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const targetId = tab.getAttribute('aria-controls');
        tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        panes.forEach((p) => {
          const active = p.id === targetId;
          p.classList.toggle('is-active', active);
          if (active && window.gsap) {
            window.gsap.fromTo(p, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' });
          }
        });
        if (axisToggles) {
          axisToggles.style.visibility = targetId === 'pane-wave' ? 'visible' : 'hidden';
        }
      });
    });
  }

  function initFooter() {
    const clockEl = document.getElementById('localClock');
    const updateClock = () => {
      if (!clockEl) return;
      clockEl.textContent = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kuala_Lumpur',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date());
    };
    updateClock();
    setInterval(updateClock, 1000);

    const footer = document.getElementById('siteFooter');
    const glow = document.getElementById('footerGlow');
    footer?.addEventListener('pointermove', (e) => {
      if (!glow) return;
      const r = footer.getBoundingClientRect();
      glow.style.left = `${e.clientX - r.left}px`;
      glow.style.top = `${e.clientY - r.top}px`;
    });
  }

  function initMotion(facesApi) {
    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    const Lenis = window.Lenis;

    if (!gsap || !ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);

    // Lenis smooth scroll
    let lenis = null;
    if (Lenis) {
      lenis = new Lenis({ duration: 1.1, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);

      // Anchor navigation via Lenis
      document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (e) => {
          const id = link.getAttribute('href');
          if (!id || id === '#') return;
          const target = document.querySelector(id);
          if (target) {
            e.preventDefault();
            lenis.scrollTo(target, { offset: -20 });
          }
        });
      });
    }

    // Hero split-text reveal
    const heroWords = document.querySelectorAll('.hero-title .split-word > i');
    gsap.from(heroWords, { yPercent: 115, duration: 0.9, stagger: 0.055, ease: 'power3.out', delay: 0.15 });

    // Section heading reveals on scroll
    document.querySelectorAll('section .split-word > i').forEach((word) => {
      if (word.closest('.hero-title')) return;
      gsap.from(word, {
        yPercent: 115,
        duration: 0.75,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: word.closest('[data-split]'),
          start: 'top 86%',
          once: true,
        },
      });
    });

    // Parallax sky glow & haze bands
    document.querySelectorAll('[data-parallax]').forEach((el) => {
      const rate = Number(el.dataset.parallax || 0.2);
      gsap.to(el, {
        y: () => -window.innerHeight * rate * 0.45,
        ease: 'none',
        scrollTrigger: {
          trigger: document.body,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        },
      });
    });

    // Two Faces scroll clip-path wipe
    const facesTrack = document.getElementById('contrast');
    if (facesTrack && window.innerWidth > 780) {
      ScrollTrigger.create({
        trigger: facesTrack,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.35,
        onUpdate: (self) => {
          facesApi.setReveal(self.progress * 100);
          const btns = document.querySelectorAll('.faces-toggle button');
          btns.forEach((b) => {
            b.classList.toggle('is-on', (self.progress >= 0.5 ? 'quake' : 'noise') === b.dataset.face);
          });
        },
      });
    }

    // Signal Passage #routePath stroke-dashoffset animation
    const routePath = document.getElementById('routePath');
    if (routePath && typeof routePath.getTotalLength === 'function') {
      const len = routePath.getTotalLength();
      routePath.style.strokeDasharray = `${len}`;
      routePath.style.strokeDashoffset = `${len}`;

      gsap.to(routePath, {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: '#signal',
          start: 'top 78%',
          end: 'center 42%',
          scrub: 0.4,
        },
      });
    }
  }

  const HARDWARE_PARTS = [
    {
      layer: 'ENCLOSURE & STATUS',
      name: 'Anodized Shell & LED Ring',
      desc: 'Beveled matte housing with smoked viewport and glowing ring synced live to the alert state.',
      spec: 'ABS / Smoked PC',
      cost: 'RM 28',
      rot: { x: 0.48, y: -0.62 },
      explode: 0.0,
      dist: 6.2,
    },
    {
      layer: 'LOCAL DISPLAY',
      name: '0.96" SSD1306 OLED',
      desc: 'Exterior top-mounted screen displaying live frequency (Hz), acceleration (g), and waveform.',
      spec: '128×64 · I2C 0x3C',
      cost: 'RM 14',
      rot: { x: 0.96, y: -0.18 },
      explode: 0.25,
      dist: 5.3,
    },
    {
      layer: 'EDGE CONTROLLER',
      name: 'ESP32-WROOM Mainboard',
      desc: 'Dual-core MCU running the 0.5–10 Hz filter, OLED driver, and wireless telemetry locally.',
      spec: '240 MHz · Wi-Fi/BLE',
      cost: 'RM 26',
      rot: { x: 0.78, y: -0.85 },
      explode: 0.78,
      dist: 5.7,
    },
    {
      layer: 'PRIMARY SENSOR',
      name: 'MPU6050 3-Axis IMU',
      desc: 'Precision MEMS accelerometer capturing X/Y/Z ground acceleration at 100 Hz.',
      spec: '3-Axis · I2C 0x68',
      cost: 'RM 10',
      rot: { x: 0.85, y: 0.52 },
      explode: 0.92,
      dist: 5.8,
    },
    {
      layer: 'SECONDARY GATE',
      name: 'SW-420 Vibration Switch',
      desc: 'Independent mechanical trigger cross-checked against the MPU6050 to stop false alarms.',
      spec: 'Digital GPIO · 3.3V',
      cost: 'RM 6',
      rot: { x: 0.82, y: -1.15 },
      explode: 0.92,
      dist: 5.8,
    },
    {
      layer: 'POWER & ACOUSTIC',
      name: 'Piezo Buzzer & 18650 Cell',
      desc: 'Offline backup battery and high-SPL siren keep protection active during power outages.',
      spec: '3.7V 2600 mAh · USB-C',
      cost: 'RM 51',
      rot: { x: 0.62, y: 0.95 },
      explode: 1.0,
      dist: 6.1,
    },
  ];

  function initHardwareControls() {
    const layerEl = document.getElementById('hwPartLayer');
    const nameEl = document.getElementById('hwPartName');
    const descEl = document.getElementById('hwPartDesc');
    const specEl = document.getElementById('hwPartSpec');
    const costEl = document.getElementById('hwPartCost');
    const noteEl = document.getElementById('hwIsolateNote');
    const pills = Array.from(document.querySelectorAll('.part-pill'));
    const explodeSlider = document.getElementById('explodeSlider');
    const explodeVal = document.getElementById('explodeVal');
    const btnXray = document.getElementById('btnXray');
    const btnAuto = document.getElementById('btnAutoRotate');
    const btnReset = document.getElementById('btnReset3D');

    let xray = false;
    let auto = true;
    let isolatedIdx = null;

    function setExplodeUI(val01) {
      const pct = Math.round(Math.max(0, Math.min(1, val01)) * 100);
      if (explodeSlider) explodeSlider.value = String(pct);
      if (explodeVal) explodeVal.textContent = `${pct}%`;
    }

    function showCard(idx) {
      const p = HARDWARE_PARTS[idx] || HARDWARE_PARTS[0];
      if (layerEl) layerEl.textContent = p.layer;
      if (nameEl) nameEl.textContent = p.name;
      if (descEl) descEl.textContent = p.desc;
      if (specEl) specEl.textContent = p.spec;
      if (costEl) costEl.textContent = p.cost;
    }

    function selectPart(idx) {
      // Clicking the currently isolated part toggles back to Show All
      if (isolatedIdx === idx) {
        isolatedIdx = null;
        pills.forEach((b) => b.classList.remove('is-active'));
        if (noteEl) noteEl.textContent = 'Showing all parts · Click any part to isolate';
        setExplodeUI(0);
        window.dispatchEvent(new CustomEvent('quakesense:hw-part', {
          detail: { isolateIdx: null, explode: 0, dist: 6.0, rot: { x: 0.52, y: -0.58 } },
        }));
        return;
      }

      isolatedIdx = idx;
      const p = HARDWARE_PARTS[idx] || HARDWARE_PARTS[0];
      showCard(idx);
      pills.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.part) === idx));
      if (noteEl) noteEl.textContent = `Isolated: ${p.name} — Click again or Reset for all`;
      setExplodeUI(p.explode);

      window.dispatchEvent(new CustomEvent('quakesense:hw-part', {
        detail: { ...p, isolateIdx: idx },
      }));
    }

    pills.forEach((btn) => {
      btn.addEventListener('click', () => selectPart(Number(btn.dataset.part)));
    });

    // Clicking any floating 3D callout label also isolates that part
    window.addEventListener('quakesense:hw-label-click', (e) => {
      if (e.detail && typeof e.detail.partIdx === 'number') {
        selectPart(e.detail.partIdx);
      }
    });

    explodeSlider?.addEventListener('input', () => {
      const v = Number(explodeSlider.value) / 100;
      setExplodeUI(v);
      window.dispatchEvent(new CustomEvent('quakesense:hw-explode', { detail: { value: v } }));
    });

    btnXray?.addEventListener('click', () => {
      xray = !xray;
      btnXray.setAttribute('aria-pressed', String(xray));
      window.dispatchEvent(new CustomEvent('quakesense:hw-xray', { detail: { on: xray } }));
    });

    btnAuto?.addEventListener('click', () => {
      auto = !auto;
      btnAuto.setAttribute('aria-pressed', String(auto));
      window.dispatchEvent(new CustomEvent('quakesense:hw-auto', { detail: { on: auto } }));
    });

    btnReset?.addEventListener('click', () => {
      xray = false;
      auto = true;
      isolatedIdx = null;
      btnXray?.setAttribute('aria-pressed', 'false');
      btnAuto?.setAttribute('aria-pressed', 'true');
      showCard(0);
      pills.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.part) === 0));
      if (noteEl) noteEl.textContent = 'Click any part to isolate · Click again for all';
      setExplodeUI(0);
      window.dispatchEvent(new CustomEvent('quakesense:hw-reset'));
    });

    // Populate card cleanly on load
    showCard(0);
  }

  function initShortcuts() {
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'm' || e.key === 'M') {
        window.QuakeAlarm?.toggleMute?.();
      } else if (e.key === 'Escape' && window.QuakeAlarm?.isSounding?.()) {
        window.QuakeAlarm.stop();
        window.QuakeDashboard?.resetToCalm?.();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    splitHeadlineWords();
    initThemeToggle();
    initHeaderAndNav();
    initRouteNodes();
    initHardwareControls();
    const facesApi = initTwoFacesControls();
    initLabTabs();
    initFooter();
    initShortcuts();
    initMotion(facesApi);
  });
})();
