/* ============================================================================
   QuakeSense IoT — Pipeline Explorer, Flowchart Tracer & User Profiles
   ============================================================================ */

(function () {
  const STAGES = {
    1: {
      badge: 'EDGE SENSING',
      title: '01. Continuous Dual-Sensor Detection',
      desc: 'The MPU6050 samples 3-axis acceleration (X, Y, Z) at 100 Hz while the SW-420 mechanical vibration switch provides an independent hardware latch.',
      hw: 'MPU6050 (I2C) + SW-420 (GPIO)',
      lat: '~10 ms / sample',
      file: '01_raw_sample.json',
      packet: (st) => ({
        device_id: 'QS-01-BLK-A',
        stage: 'detect',
        accel_x: Number(st.accelX.toFixed(3)),
        accel_y: Number(st.accelY.toFixed(3)),
        accel_z: Number(st.accelZ.toFixed(3)),
        sw420_latch: st.alertState !== 'normal',
      }),
    },
    2: {
      badge: 'DSP FILTERING',
      title: '02. Band-Pass Filter & Window Check',
      desc: 'A lightweight ESP32 filter strips DC gravity offset and isolates the 0.5–10 Hz seismic frequency band, rejecting sharp sub-second footsteps and door knocks.',
      hw: 'ESP32 Dual-Core (240 MHz)',
      lat: '~45 ms FFT window',
      file: '02_filtered_frame.json',
      packet: (st) => ({
        device_id: 'QS-01-BLK-A',
        stage: 'filter',
        freq_hz: Number(st.freqHz.toFixed(1)),
        band_pass: '0.5-10.0 Hz',
        in_seismic_band: st.freqHz >= 0.5 && st.freqHz <= 10,
        duration_s: Number((st.durationS || 0).toFixed(2)),
      }),
    },
    3: {
      badge: 'WIRELESS LINK',
      title: '03. Low-Latency Packet Transmission',
      desc: 'Verified JSON summaries stream over Wi-Fi (MQTT / WebSocket) to the live dashboard. If Wi-Fi drops, local buzzer and LED logic keep running uninterrupted.',
      hw: 'Wi-Fi 2.4 GHz (MQTT / WS)',
      lat: '~120 ms broker RTT',
      file: '03_mqtt_publish.json',
      packet: (st) => ({
        topic: 'quakesense/qs01/telemetry',
        qos: st.alertState === 'critical' ? 2 : 0,
        peak_g: Number(st.peakG.toFixed(3)),
        freq_hz: Number(st.freqHz.toFixed(1)),
        battery_pct: 94,
        offline_ready: true,
      }),
    },
    4: {
      badge: 'CLASSIFICATION',
      title: '04. Tiered P-Wave / S-Wave Analysis',
      desc: 'Compares peak acceleration against the active threshold slider and duration gate to classify baseline, filtered noise, amber advisory, or critical S-wave.',
      hw: 'Rule Engine / Threshold Gate',
      lat: '~200 ms decision',
      file: '04_classification.json',
      packet: (st) => ({
        device_id: 'QS-01-BLK-A',
        stage: 'classify',
        threshold_g: Number(st.threshold.toFixed(2)),
        mmi_estimate: st.mmi,
        status: st.alertState.toUpperCase(),
        false_alarm_gate: st.alertState === 'filtered' ? 'BLOCKED' : 'PASSED',
      }),
    },
    5: {
      badge: 'MULTI-CHANNEL ACTUATION',
      title: '05. Instant Alert, Siren & Relay Trigger',
      desc: 'Drives the local piezo siren, RGB status ring, web alert overlay, simulated Telegram push notification, and concept safety relays for gas shutoff or exit doors.',
      hw: 'Piezo + RGB LED + Webhook',
      lat: '< 1.8 s end-to-end',
      file: '05_alert_dispatch.json',
      packet: (st) => ({
        device_id: 'QS-01-BLK-A',
        status: st.alertState.toUpperCase(),
        siren_active: st.alertState === 'critical',
        telegram_push: st.alertState === 'critical' || st.alertState === 'advisory',
        gas_relay: st.alertState === 'critical' ? 'SIM_OFF' : 'NORMAL',
      }),
    },
  };

  const USER_PROFILES = {
    schools: {
      desc: 'Instant hallway and hostel-floor alerts give students precious seconds to duck under desks before peak shaking arrives.',
      priority: 'P-Wave Amber → PA Siren',
      mount: 'Stairwell Core Column',
      relay: 'Unlock Magnetic Exits',
    },
    highrise: {
      desc: 'Upper floors amplify low-frequency sway; room-level nodes warn sleeping families faster than delayed broadcast messages.',
      priority: 'Local Buzzer + Phone Push',
      mount: 'Structural Shear Wall',
      relay: 'Kitchen Gas Shutoff (Sim)',
    },
    hospitals: {
      desc: 'Early advisory lets clinic staff stabilize equipment and secure sensitive rooms before stronger S-waves reach the ward.',
      priority: 'Silent Banner → Ward Alert',
      mount: 'Corridor Ground Anchor',
      relay: 'Isolate Utility Valve',
    },
    facilities: {
      desc: 'Centralized multi-floor telemetry logs every tremor and filtered knock to support rapid post-event inspection checklists.',
      priority: 'Dashboard Log + Webhook',
      mount: 'Server Room Plinth',
      relay: 'Auto-Log / Door Release',
    },
  };

  let activeStage = 1;

  function highlightJSON(obj) {
    const raw = JSON.stringify(obj, null, 2);
    return raw.replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
      (match) => {
        if (/^"/.test(match)) {
          if (/:$/.test(match)) return `<span class="tok-k">${match}</span>`;
          return `<span class="tok-s">${match}</span>`;
        }
        return `<span class="tok-n">${match}</span>`;
      }
    );
  }

  function renderStage(stageNum) {
    activeStage = Number(stageNum);
    const data = STAGES[activeStage] || STAGES[1];
    const st = window.QuakeState.get();

    document.querySelectorAll('.pipe-step').forEach((btn) => {
      const on = Number(btn.dataset.stage) === activeStage;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });

    document.getElementById('pipe-badge').textContent = data.badge;
    document.getElementById('pipe-title').textContent = data.title;
    document.getElementById('pipe-desc').textContent = data.desc;
    document.getElementById('pipe-hw').textContent = data.hw;
    document.getElementById('pipe-lat').textContent = data.lat;
    document.getElementById('pipe-json-title').textContent = `${data.file} · live synced`;
    document.getElementById('pipe-json-state').textContent = st.alertState.toUpperCase();
    document.getElementById('pipe-json').innerHTML = highlightJSON(data.packet(st));
  }

  function setFlowTrace(mode) {
    document.querySelectorAll('[data-flow]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.flow === mode);
    });

    const inputTitle = document.getElementById('flow-input-title');
    const inputMeta = document.getElementById('flow-input-meta');
    const outNoise = document.getElementById('flow-out-noise');
    const outQuake = document.getElementById('flow-out-quake');

    if (mode === 'noise') {
      inputTitle.textContent = 'Sudden Mechanical Impulse';
      inputMeta.textContent = '0.35s spike · 18.4 Hz (footstep / door)';
      outNoise.className = 'flow-node is-noise-hit';
      outQuake.className = 'flow-node is-dim';
    } else {
      inputTitle.textContent = 'Sustained Ground Wave';
      inputMeta.textContent = '3.2s continuous · 5.4 Hz (S-wave)';
      outNoise.className = 'flow-node is-dim';
      outQuake.className = 'flow-node is-quake-hit';
    }
  }

  function selectUser(key) {
    const profile = USER_PROFILES[key] || USER_PROFILES.schools;
    document.querySelectorAll('.user-tab').forEach((tab) => {
      const on = tab.dataset.user === key;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
    });
    document.getElementById('ud-desc').textContent = profile.desc;
    document.getElementById('ud-priority').textContent = profile.priority;
    document.getElementById('ud-mount').textContent = profile.mount;
    document.getElementById('ud-relay').textContent = profile.relay;
  }

  function init() {
    renderStage(1);

    document.querySelectorAll('.pipe-step').forEach((btn) => {
      btn.addEventListener('click', () => renderStage(btn.dataset.stage));
    });

    document.querySelectorAll('[data-flow]').forEach((btn) => {
      btn.addEventListener('click', () => setFlowTrace(btn.dataset.flow));
    });

    document.querySelectorAll('.user-tab').forEach((tab) => {
      tab.addEventListener('click', () => selectUser(tab.dataset.user));
    });

    // Keep JSON packet live-synced whenever global alert state changes
    window.QuakeState?.subscribe('quakesense:state', (st) => {
      renderStage(activeStage);
      if (st.alertState === 'critical' || st.alertState === 'advisory') {
        setFlowTrace('quake');
      } else if (st.alertState === 'filtered') {
        setFlowTrace('noise');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
