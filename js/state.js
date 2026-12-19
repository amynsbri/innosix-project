/* ============================================================================
   QuakeSense IoT — Shared Telemetry & Alert State Bus
   Syncs the navbar pill, hero readout, 3D hardware LED/OLED, JSON pipeline,
   and alarm system across the entire landing page.
   ============================================================================ */

(function () {
  const STATE_META = {
    normal:   { label: 'NORMAL',   heroLabel: 'MONITORING ACTIVE', desc: 'Monitoring baseline' },
    filtered: { label: 'FILTERED', heroLabel: 'NOISE FILTERED',    desc: 'High-frequency spike rejected' },
    advisory: { label: 'ADVISORY', heroLabel: 'P-WAVE ADVISORY',   desc: 'Minor seismic wave detected' },
    critical: { label: 'CRITICAL', heroLabel: 'S-WAVE ALARM',      desc: 'Evacuation siren triggered' },
  };

  const state = {
    alertState: 'normal', // 'normal' | 'filtered' | 'advisory' | 'critical'
    scenario: 'calm',     // 'calm' | 'noise' | 'tremor' | 'quake'
    threshold: 0.14,      // g trigger threshold
    peakG: 0.012,
    freqHz: 0.4,
    accelX: 0.004,
    accelY: -0.003,
    accelZ: 0.012,
    durationS: 0,
    mmi: 'I',
    mmiDesc: 'Not felt',
    muted: false,
    alarmManualTest: false,
  };

  function emit(name, detail) {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  }

  function applyBodyState() {
    document.body.setAttribute('data-state', state.alertState);
    const meta = STATE_META[state.alertState] || STATE_META.normal;
    const navText = document.getElementById('nav-status-text');
    const heroText = document.getElementById('hero-status-label');
    if (navText) navText.textContent = meta.label;
    if (heroText) heroText.textContent = meta.heroLabel;
  }

  window.QuakeState = {
    get() {
      return { ...state };
    },
    getMeta(s = state.alertState) {
      return STATE_META[s] || STATE_META.normal;
    },
    setAlertState(nextState, extra = {}) {
      const changed = state.alertState !== nextState;
      state.alertState = nextState;
      Object.assign(state, extra);
      applyBodyState();
      if (changed || extra.forceEmit) {
        emit('quakesense:state', { ...state });
      }
    },
    updateTelemetry(patch) {
      Object.assign(state, patch);
      emit('quakesense:telemetry', { ...state });
    },
    setThreshold(val) {
      state.threshold = Number(val);
      emit('quakesense:threshold', { threshold: state.threshold });
    },
    setMuted(muted) {
      state.muted = Boolean(muted);
      emit('quakesense:mute', { muted: state.muted });
    },
    subscribe(eventName, fn) {
      window.addEventListener(eventName, (e) => fn(e.detail));
      return () => window.removeEventListener(eventName, fn);
    },
  };

  // Initialize body attribute immediately
  applyBodyState();
})();
