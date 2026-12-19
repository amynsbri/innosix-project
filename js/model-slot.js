/* ============================================================================
   QuakeSense IoT — Drop-In 3D Model Mount Manager & CSS-3D Prototype
   Exposes window.QuakeSense3D so a real Three.js / GLTFLoader / <model-viewer>
   model can replace the built-in CSS-3D hardware stack in one call without
   rewriting the surrounding UI or controls.
   ============================================================================ */

(function () {
  const HARDWARE_PARTS = [
    {
      id: 1,
      layer: 'LAYER 06 · ENCLOSURE',
      name: 'Smoked Cover & LED Ring',
      desc: 'Matte-slate polycarbonate top shell with an integrated optical diffuser ring that broadcasts system status across a room in Green, Amber, or Red.',
      specs: [
        ['Material', 'ABS / Smoked PC'],
        ['Visual Ring', '3.3V Addressable RGB'],
        ['Mounting', 'Dual Wall-Mount Ears'],
        ['Est. Cost', 'RM 28.00'],
      ],
      why: 'Guarantees instant glanceable alert clarity in noisy classrooms or corridors where audio alone can be missed.',
      pose: { rx: 56, rz: -28, explode: 0.48 },
    },
    {
      id: 2,
      layer: 'LAYER 05 · DISPLAY',
      name: '0.96" SSD1306 OLED Display',
      desc: 'High-contrast monochrome readout displaying live dominant frequency (Hz), peak acceleration (g), Wi-Fi link, and active detection mode.',
      specs: [
        ['Resolution', '128 × 64 px'],
        ['Interface', 'I2C (Addr 0x3C)'],
        ['Supply', '3.3V DC'],
        ['Est. Cost', 'RM 14.00'],
      ],
      why: 'Lets installers verify sensor noise baseline and wireless health directly on the unit without opening a laptop.',
      pose: { rx: 46, rz: -12, explode: 0.62 },
    },
    {
      id: 3,
      layer: 'LAYER 04 · CONTROLLER',
      name: 'ESP32 DevKit V1 Mainboard',
      desc: 'Dual-core microcontroller running the 0.5–10 Hz band-pass filter, dual-sensor verification gate, local OLED driver, and MQTT / BLE telemetry.',
      specs: [
        ['MCU', '240 MHz Dual-Core'],
        ['Radio', 'Wi-Fi 2.4 GHz + BLE'],
        ['Power', '5V USB-C / 3.3V Logic'],
        ['Est. Cost', 'RM 26.00'],
      ],
      why: 'Performs real-time edge filtering locally so alarms trigger in under 2 seconds even if cloud Wi-Fi drops.',
      pose: { rx: 58, rz: -42, explode: 0.72 },
    },
    {
      id: 4,
      layer: 'LAYER 03 · PRIMARY SENSOR',
      name: 'MPU6050 3-Axis Accelerometer',
      desc: 'Precision MEMS IMU measuring X, Y, and Z ground acceleration at 100 Hz to detect sustained low-frequency P-waves and S-waves.',
      specs: [
        ['Axes', '3-Axis Accel + Gyro'],
        ['Interface', 'I2C (Addr 0x68)'],
        ['Sample Rate', '100 Hz Band-Pass'],
        ['Est. Cost', 'RM 10.00'],
      ],
      why: 'Captures full multi-axis waveform shape and frequency spectrum rather than a blunt on/off vibration threshold.',
      pose: { rx: 62, rz: -22, explode: 0.85 },
    },
    {
      id: 5,
      layer: 'LAYER 03 · SECONDARY GATE',
      name: 'SW-420 Vibration Switch',
      desc: 'Digital mechanical vibration sensor acting as an independent verification latch alongside the MPU6050 accelerometer.',
      specs: [
        ['Output', 'Digital GPIO Trigger'],
        ['Adjustment', 'On-Board Potentiometer'],
        ['Supply', '3.3–5V DC'],
        ['Est. Cost', 'RM 6.00'],
      ],
      why: 'Cross-verifying two distinct sensor types sharply cuts spurious false triggers from brief bumps or electrical noise.',
      pose: { rx: 60, rz: 24, explode: 0.85 },
    },
    {
      id: 6,
      layer: 'LAYER 02 · ACOUSTIC ALERT',
      name: 'Active Piezo Siren Buzzer',
      desc: 'High-SPL cylindrical piezo sounder driven by the ESP32 through a transistor stage for reliable local evacuation warnings.',
      specs: [
        ['Type', 'Active Piezo Module'],
        ['Control', 'PWM / GPIO Relay'],
        ['Offline Mode', 'Independent of Wi-Fi'],
        ['Est. Cost', 'RM 5.00'],
      ],
      why: 'Delivers an immediate physical siren inside the room even during complete internet or power outages.',
      pose: { rx: 52, rz: 36, explode: 0.92 },
    },
    {
      id: 7,
      layer: 'LAYER 02 · BACKUP POWER',
      name: '18650 Li-ion + TP4056 Charger',
      desc: 'Rechargeable backup battery cell paired with USB-C TP4056 charge/protection circuitry for continuous 24/7 operation through blackouts.',
      specs: [
        ['Capacity', '3.7V / 2600 mAh'],
        ['Charging', 'TP4056 USB-C 5V'],
        ['Protection', 'Over-Charge / Short'],
        ['Est. Cost', 'RM 46.00 (incl. wires)'],
      ],
      why: 'Power loss often strikes immediately before or during strong earthquakes—battery backup keeps sensing alive.',
      pose: { rx: 58, rz: -52, explode: 0.96 },
    },
  ];

  /* Build markup for the CSS-3D interactive hardware stack */
  function createHardwareDOM(slotName) {
    const showPins = slotName === 'inspector';
    const root = document.createElement('div');
    root.className = 'qs3d-wrap';
    root.style.cssText = 'position:relative;display:grid;place-items:center;width:100%;height:100%;perspective:1100px;';

    root.innerHTML = `
      <div class="qs3d-shadow" aria-hidden="true"></div>
      <div class="qs3d-rig" data-rig="${slotName}">
        <!-- Layer 1: Base Rugged Enclosure -->
        <div class="qs-layer qs-layer--base">
          <div class="qs-layer__face">
            <span class="mount-ear mount-ear--l"></span>
            <span class="mount-ear mount-ear--r"></span>
            <span class="rubber-foot rf-1"></span>
            <span class="rubber-foot rf-2"></span>
            <span class="rubber-foot rf-3"></span>
            <span class="rubber-foot rf-4"></span>
          </div>
        </div>

        <!-- Layer 2: Battery, TP4056, Piezo Buzzer -->
        <div class="qs-layer qs-layer--power">
          <div class="qs-layer__face">
            <div class="part-battery">18650 · 3.7V</div>
            <div class="part-tp4056">TP4056</div>
            <div class="part-buzzer">PIEZO</div>
            ${showPins ? '<button type="button" class="qs-pin qs-pin--6" data-pin="6" title="Piezo Buzzer">6</button>' : ''}
            ${showPins ? '<button type="button" class="qs-pin qs-pin--7" data-pin="7" title="18650 Battery">7</button>' : ''}
          </div>
        </div>

        <!-- Layer 3: Dual Sensors (MPU6050 + SW-420) -->
        <div class="qs-layer qs-layer--sensors">
          <div class="qs-layer__face">
            <div class="part-mpu">
              <span class="part-mpu__ic"></span>
              <span>MPU6050</span>
            </div>
            <div class="part-sw420">
              <span class="part-sw420__pot"></span>
              <span>SW-420</span>
              <span class="part-sw420__cyl"></span>
            </div>
            ${showPins ? '<button type="button" class="qs-pin qs-pin--4" data-pin="4" title="MPU6050 IMU">4</button>' : ''}
            ${showPins ? '<button type="button" class="qs-pin qs-pin--5" data-pin="5" title="SW-420 Sensor">5</button>' : ''}
          </div>
        </div>

        <!-- Layer 4: ESP32 DevKit PCB -->
        <div class="qs-layer qs-layer--pcb">
          <div class="qs-layer__face">
            <span class="pcb-usbc"></span>
            <span class="pcb-pins pcb-pins--t"></span>
            <span class="pcb-pins pcb-pins--b"></span>
            <div class="part-esp32">
              <div class="part-esp32__shield">ESP32<br>WROOM</div>
              <div class="part-esp32__info">2.4GHz<br>DUAL<br>MCU</div>
            </div>
            <span class="pcb-antenna"></span>
            ${showPins ? '<button type="button" class="qs-pin qs-pin--3" data-pin="3" title="ESP32 DevKit">3</button>' : ''}
          </div>
        </div>

        <!-- Layer 5: 0.96" OLED Display -->
        <div class="qs-layer qs-layer--oled">
          <div class="qs-layer__face">
            <div class="part-oled">
              <div class="oled-top"><span>QS-01</span><span>WI-FI ●</span></div>
              <div class="oled-mid" data-oled-hz>0.4 Hz</div>
              <div class="oled-bot"><span data-oled-g>0.012 g</span><span data-oled-st>NORMAL</span></div>
            </div>
            ${showPins ? '<button type="button" class="qs-pin qs-pin--2" data-pin="2" title="0.96 OLED Display">2</button>' : ''}
          </div>
        </div>

        <!-- Layer 6: Smoked Top Lid + LED Ring -->
        <div class="qs-layer qs-layer--lid">
          <div class="qs-layer__face">
            <div class="lid-window"></div>
            <div class="lid-led-ring"></div>
            <span class="lid-brand">QUAKESENSE</span>
            ${showPins ? '<button type="button" class="qs-pin qs-pin--1" data-pin="1" title="LED Ring & Cover">1</button>' : ''}
          </div>
        </div>
      </div>
    `;
    return root;
  }

  /* Built-in CSS-3D prototype adapter implementing the exact same interface
     that future Three.js / GLTFLoader adapters will implement. */
  function createCss3dAdapter(slotName, options = {}) {
    return {
      name: 'CSS-3D PROTOTYPE',
      mount(container, api) {
        const dom = createHardwareDOM(slotName);
        container.innerHTML = '';
        container.appendChild(dom);

        const rig = dom.querySelector('.qs3d-rig');
        const oledHz = dom.querySelector('[data-oled-hz]');
        const oledG = dom.querySelector('[data-oled-g]');
        const oledSt = dom.querySelector('[data-oled-st]');

        let rx = options.initialRx ?? 58;
        let rz = options.initialRz ?? -34;
        let targetRx = rx;
        let targetRz = rz;
        let zoom = options.initialZoom ?? (slotName === 'hero' ? 0.96 : 1.15);
        let targetZoom = zoom;
        let explode = 0;
        let autoRotate = Boolean(options.autoRotate);
        let dragging = false;
        let lastX = 0;
        let lastY = 0;
        let rafId = null;

        function applyTransform() {
          rig.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
          rig.style.setProperty('--rz', `${rz.toFixed(2)}deg`);
          rig.style.setProperty('--zoom', zoom.toFixed(3));
          rig.style.setProperty('--explode', explode.toFixed(3));
          if (slotName === 'hero') {
            const angleEl = document.getElementById('hero-angle-readout');
            if (angleEl) {
              angleEl.textContent = `${Math.round(rx)}° / ${Math.round(rz)}°`;
            }
          }
        }

        function tick() {
          if (autoRotate && !dragging) {
            targetRz += 0.22;
          }
          // Smooth inertia damping
          rx += (targetRx - rx) * 0.14;
          rz += (targetRz - rz) * 0.14;
          zoom += (targetZoom - zoom) * 0.14;
          applyTransform();
          rafId = requestAnimationFrame(tick);
        }

        function onPointerDown(e) {
          if (e.target.closest('.qs-pin')) return;
          dragging = true;
          lastX = e.clientX;
          lastY = e.clientY;
          container.setPointerCapture?.(e.pointerId);
        }

        function onPointerMove(e) {
          if (!dragging) return;
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          lastX = e.clientX;
          lastY = e.clientY;
          targetRz += dx * 0.55;
          targetRx = Math.max(12, Math.min(82, targetRx - dy * 0.45));
        }

        function onPointerUp(e) {
          dragging = false;
          container.releasePointerCapture?.(e.pointerId);
        }

        function onWheel(e) {
          if (!options.allowWheelZoom) return;
          e.preventDefault();
          const delta = e.deltaY * -0.0012;
          targetZoom = Math.max(0.7, Math.min(1.75, targetZoom + delta));
        }

        function onPinClick(e) {
          const pin = e.target.closest('.qs-pin');
          if (!pin) return;
          const id = Number(pin.dataset.pin);
          api.onHotspotClick?.(id);
        }

        container.addEventListener('pointerdown', onPointerDown);
        container.addEventListener('pointermove', onPointerMove);
        container.addEventListener('pointerup', onPointerUp);
        container.addEventListener('pointercancel', onPointerUp);
        container.addEventListener('wheel', onWheel, { passive: false });
        dom.addEventListener('click', onPinClick);

        tick();

        return {
          setExplode(t) {
            explode = Math.max(0, Math.min(1, Number(t)));
          },
          setXray(on) {
            rig.classList.toggle('is-xray', Boolean(on));
          },
          setAutoRotate(on) {
            autoRotate = Boolean(on);
          },
          setAlertState(state) {
            if (oledSt) {
              const meta = window.QuakeState?.getMeta(state);
              oledSt.textContent = meta ? meta.label : state.toUpperCase();
            }
          },
          updateTelemetry({ peakG, freqHz }) {
            if (oledHz && typeof freqHz === 'number') {
              oledHz.textContent = `${freqHz.toFixed(1)} Hz`;
            }
            if (oledG && typeof peakG === 'number') {
              oledG.textContent = `${peakG.toFixed(3)} g`;
            }
          },
          focusHotspot(id) {
            const part = HARDWARE_PARTS.find((p) => p.id === id);
            if (!part) return;
            targetRx = part.pose.rx;
            targetRz = part.pose.rz;
            dom.querySelectorAll('.qs-pin').forEach((el) => {
              el.classList.toggle('is-selected', Number(el.dataset.pin) === id);
            });
          },
          reset() {
            targetRx = options.initialRx ?? 58;
            targetRz = options.initialRz ?? -34;
            targetZoom = options.initialZoom ?? (slotName === 'hero' ? 0.96 : 1.15);
            explode = 0;
            rig.classList.remove('is-xray');
          },
          dispose() {
            if (rafId) cancelAnimationFrame(rafId);
            container.removeEventListener('pointerdown', onPointerDown);
            container.removeEventListener('pointermove', onPointerMove);
            container.removeEventListener('pointerup', onPointerUp);
            container.removeEventListener('pointercancel', onPointerUp);
            container.removeEventListener('wheel', onWheel);
            dom.removeEventListener('click', onPinClick);
            container.innerHTML = '';
          },
        };
      },
    };
  }

  /* Registry for all mount slots ('hero' and 'inspector') */
  const slots = {};

  function selectInspectorPart(partId, focusCamera = true) {
    const part = HARDWARE_PARTS.find((p) => p.id === Number(partId)) || HARDWARE_PARTS[0];
    document.getElementById('part-counter').textContent = `0${part.id} / 07`;
    document.getElementById('part-layer').textContent = part.layer;
    document.getElementById('part-name').textContent = part.name;
    document.getElementById('part-desc').textContent = part.desc;
    document.getElementById('part-why').textContent = part.why;

    const specsEl = document.getElementById('part-specs');
    specsEl.innerHTML = part.specs
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
      .join('');

    document.querySelectorAll('.part-pill').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.part) === part.id);
    });

    if (focusCamera && slots.inspector?.instance) {
      slots.inspector.instance.focusHotspot?.(part.id);
      const explodeSlider = document.getElementById('explode-slider');
      const currentExp = Number(explodeSlider?.value || 0) / 100;
      if (currentExp < part.pose.explode * 0.65 && explodeSlider) {
        const nextVal = Math.round(part.pose.explode * 100);
        explodeSlider.value = String(nextVal);
        document.getElementById('explode-val').textContent = `${nextVal}%`;
        slots.inspector.instance.setExplode?.(nextVal / 100);
      }
    }
  }

  function mountAdapter(slotName, adapter, options = {}) {
    const container = document.querySelector(`[data-model-slot="${slotName}"]`);
    if (!container) return null;

    if (slots[slotName]?.instance?.dispose) {
      slots[slotName].instance.dispose();
    }

    const instance = adapter.mount(container, {
      slotName,
      onHotspotClick: (id) => selectInspectorPart(id, true),
    });

    slots[slotName] = { adapter, instance, container };
    container.dataset.activeAdapter = adapter.name || 'custom';

    // Sync badge text if present
    const badge = document.getElementById(`${slotName}-mount-badge`);
    if (badge && adapter.name) {
      badge.textContent = slotName === 'hero' && adapter.name === 'CSS-3D PROTOTYPE'
        ? '3D SLOT READY'
        : adapter.name;
    }

    // Apply current global alert state immediately
    const cur = window.QuakeState?.get();
    if (cur) {
      instance.setAlertState?.(cur.alertState);
      instance.updateTelemetry?.(cur);
    }

    return instance;
  }

  /* Public API for future .glb / Three.js integration */
  window.QuakeSense3D = {
    parts: HARDWARE_PARTS,
    mountAdapter,
    selectPart: selectInspectorPart,
    getSlot(slotName) {
      return slots[slotName]?.instance || null;
    },
    listSlots() {
      return Object.keys(slots);
    },
  };

  /* Boot default CSS-3D prototype in both slots & wire UI controls */
  function init() {
    mountAdapter('hero', createCss3dAdapter('hero', {
      autoRotate: true,
      initialRx: 58,
      initialRz: -34,
      initialZoom: 0.94,
      allowWheelZoom: false,
    }));

    mountAdapter('inspector', createCss3dAdapter('inspector', {
      autoRotate: false,
      initialRx: 56,
      initialRz: -32,
      initialZoom: 1.15,
      allowWheelZoom: true,
    }));

    // Render initial part specs without forcing explode on load
    selectInspectorPart(1, false);

    // Sync live alert state & OLED telemetry to all mounted 3D slots
    window.QuakeState?.subscribe('quakesense:state', (st) => {
      Object.values(slots).forEach(({ instance }) => {
        instance?.setAlertState?.(st.alertState);
      });
    });

    window.QuakeState?.subscribe('quakesense:telemetry', (st) => {
      Object.values(slots).forEach(({ instance }) => {
        instance?.updateTelemetry?.(st);
      });
    });

    // Hero toolbar controls
    const heroRotateBtn = document.getElementById('hero-rotate-btn');
    const heroExplodeBtn = document.getElementById('hero-explode-btn');
    heroRotateBtn?.addEventListener('click', () => {
      const on = heroRotateBtn.getAttribute('aria-pressed') !== 'true';
      heroRotateBtn.setAttribute('aria-pressed', String(on));
      slots.hero?.instance?.setAutoRotate?.(on);
    });
    heroExplodeBtn?.addEventListener('click', () => {
      const on = heroExplodeBtn.getAttribute('aria-pressed') !== 'true';
      heroExplodeBtn.setAttribute('aria-pressed', String(on));
      slots.hero?.instance?.setExplode?.(on ? 0.72 : 0);
    });

    // Inspector toolbar controls
    const autoBtn = document.getElementById('btn-autorotate');
    const xrayBtn = document.getElementById('btn-xray');
    const resetBtn = document.getElementById('btn-reset-view');
    const explodeSlider = document.getElementById('explode-slider');
    const explodeVal = document.getElementById('explode-val');

    autoBtn?.addEventListener('click', () => {
      const on = autoBtn.getAttribute('aria-pressed') !== 'true';
      autoBtn.setAttribute('aria-pressed', String(on));
      slots.inspector?.instance?.setAutoRotate?.(on);
    });

    xrayBtn?.addEventListener('click', () => {
      const on = xrayBtn.getAttribute('aria-pressed') !== 'true';
      xrayBtn.setAttribute('aria-pressed', String(on));
      slots.inspector?.instance?.setXray?.(on);
    });

    explodeSlider?.addEventListener('input', () => {
      const v = Number(explodeSlider.value);
      explodeVal.textContent = `${v}%`;
      slots.inspector?.instance?.setExplode?.(v / 100);
    });

    resetBtn?.addEventListener('click', () => {
      slots.inspector?.instance?.reset?.();
      slots.inspector?.instance?.setAutoRotate?.(false);
      autoBtn?.setAttribute('aria-pressed', 'false');
      xrayBtn?.setAttribute('aria-pressed', 'false');
      if (explodeSlider) explodeSlider.value = '0';
      if (explodeVal) explodeVal.textContent = '0%';
    });

    // Component pills 1..7
    document.querySelectorAll('.part-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectInspectorPart(Number(btn.dataset.part), true);
      });
    });

    // 3D Mount Guide Drawer
    const guideBtn = document.getElementById('btn-mount-guide');
    const closeGuideBtn = document.getElementById('btn-close-guide');
    const drawer = document.getElementById('mount-drawer');
    const copyBtn = document.getElementById('btn-copy-snippet');

    function setDrawer(open) {
      if (!drawer) return;
      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      guideBtn?.setAttribute('aria-pressed', String(open));
    }

    guideBtn?.addEventListener('click', () => {
      setDrawer(!drawer.classList.contains('is-open'));
    });
    closeGuideBtn?.addEventListener('click', () => setDrawer(false));

    copyBtn?.addEventListener('click', async () => {
      const raw = document.getElementById('mount-snippet')?.textContent || '';
      try {
        await navigator.clipboard.writeText(raw);
        copyBtn.textContent = 'Copied';
        setTimeout(() => (copyBtn.textContent = 'Copy Snippet'), 1500);
      } catch {
        copyBtn.textContent = 'Select manually';
        setTimeout(() => (copyBtn.textContent = 'Copy Snippet'), 1800);
      }
    });

    window.QuakeSense3D._closeDrawer = () => setDrawer(false);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
