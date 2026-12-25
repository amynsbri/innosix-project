/* ============================================================================
   INNOSIX — QuakeSense IoT Live Seismograph, Spectrum & Two-Faces Canvases
   Theme-aware 60 FPS DPR-scaled HTML5 Canvas instrumentation synced with
   the Three.js 3D hardware node, OLED screen, LED ring, and alarm siren.
   ============================================================================ */

(function () {
  const SCENARIOS = {
    calm: {
      baseAmp: 0.012,
      freq: 0.4,
      noiseAmp: 0.005,
      mmi: 'I',
      mmiDesc: 'Not felt',
      logLabel: 'BASELINE',
      logAction: 'Continuous monitoring',
      isNoiseSpike: false,
      spectrumPeakBin: 1,
    },
    noise: {
      baseAmp: 0.028,
      freq: 17.8,
      noiseAmp: 0.095,
      mmi: 'II',
      mmiDesc: 'Local impulse',
      logLabel: 'FILTERED',
      logAction: 'Spike >15 Hz rejected',
      isNoiseSpike: true,
      spectrumPeakBin: 18,
    },
    tremor: {
      baseAmp: 0.16,
      freq: 2.6,
      noiseAmp: 0.022,
      mmi: 'IV',
      mmiDesc: 'Light shaking',
      logLabel: 'ADVISORY',
      logAction: 'P-wave warning active',
      isNoiseSpike: false,
      spectrumPeakBin: 3,
    },
    quake: {
      baseAmp: 0.41,
      freq: 5.4,
      noiseAmp: 0.048,
      mmi: 'VII',
      mmiDesc: 'Strong shaking',
      logLabel: 'CRITICAL',
      logAction: 'Siren ON · Push sent',
      isNoiseSpike: false,
      spectrumPeakBin: 5,
    },
  };

  const HISTORY_LEN = 180;
  const xBuf = new Float32Array(HISTORY_LEN);
  const yBuf = new Float32Array(HISTORY_LEN);
  const zBuf = new Float32Array(HISTORY_LEN);
  const bins = new Float32Array(25); // 0..24 Hz

  let currentScenario = 'calm';
  let axisVisible = { x: true, y: true, z: true };
  let simTime = 0;
  let lastEvalState = 'normal';
  let lastKpiUpdate = 0;

  let waveCanvas, waveCtx, specCanvas, specCtx;
  let noiseFaceCanvas, noiseFaceCtx, quakeFaceCanvas, quakeFaceCtx;

  function palette() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      dark,
      grid: dark ? 'rgba(243,237,226,0.1)' : 'rgba(34,31,28,0.09)',
      mid: dark ? 'rgba(243,237,226,0.22)' : 'rgba(34,31,28,0.2)',
      text: dark ? 'rgba(243,237,226,0.58)' : 'rgba(34,31,28,0.56)',
      barIdle: dark ? 'rgba(243,237,226,0.24)' : 'rgba(34,31,28,0.22)',
      bandFill: dark ? 'rgba(184,112,47,0.14)' : 'rgba(184,112,47,0.11)',
      x: '#b8702f',
      y: '#3f6f58',
      z: dark ? '#8ba2ba' : '#5a6b82',
      warn: '#c47625',
      crit: '#b5362c',
      noise: dark ? 'rgba(243,237,226,0.68)' : 'rgba(34,31,28,0.68)',
    };
  }

  function resizeCanvas(canvas, ctx) {
    if (!canvas || !ctx) return { w: 0, h: 0 };
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return { w: 0, h: 0 };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.round(rect.width * dpr);
    const th = Math.round(rect.height * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height };
  }

  function formatTime() {
    return new Date().toLocaleTimeString('en-GB', { hour12: false });
  }

  function appendLog(typeText, hz, gVal, level, actionText) {
    const tbody = document.getElementById('event-log-body');
    if (!tbody) return;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="font-mono-sm" style="color:var(--ink-muted)">${formatTime()}</td>
      <td><span class="evt-pill evt-pill--${level}">${typeText}</span></td>
      <td class="font-mono-sm">${Number(hz).toFixed(1)}</td>
      <td class="font-mono-sm">${Number(gVal).toFixed(3)}</td>
      <td style="color:var(--ink-muted)">${actionText}</td>
    `;
    tbody.prepend(tr);
    while (tbody.children.length > 16) tbody.removeChild(tbody.lastChild);
  }

  function thresholdLabel(val) {
    if (val <= 0.08) return `${val.toFixed(2)} g · High`;
    if (val <= 0.2) return `${val.toFixed(2)} g · Balanced`;
    if (val <= 0.32) return `${val.toFixed(2)} g · Moderate`;
    return `${val.toFixed(2)} g · Strict`;
  }

  function evaluateAlertState(peakG, sc) {
    const threshold = window.QuakeState.get().threshold;
    if (sc.isNoiseSpike) return 'filtered';
    if (currentScenario === 'calm') return 'normal';
    if (currentScenario === 'quake') {
      return peakG >= threshold * 0.85 ? 'critical' : (peakG >= threshold * 0.45 ? 'advisory' : 'normal');
    }
    if (currentScenario === 'tremor') {
      if (peakG >= threshold * 1.45) return 'critical';
      return peakG >= threshold * 0.65 ? 'advisory' : 'normal';
    }
    return 'normal';
  }

  function applyScenario(name, options = {}) {
    if (!SCENARIOS[name]) return;
    currentScenario = name;
    const sc = SCENARIOS[name];

    document.querySelectorAll('.scen-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.scenario === name);
    });

    const nextState = evaluateAlertState(sc.baseAmp, sc);
    lastEvalState = nextState;

    window.QuakeState.setAlertState(nextState, {
      scenario: name,
      peakG: sc.baseAmp,
      freqHz: sc.freq,
      mmi: sc.mmi,
      mmiDesc: sc.mmiDesc,
      durationS: sc.isNoiseSpike ? 0.35 : (name === 'calm' ? 0 : 2.8),
      alarmManualTest: false,
      forceEmit: true,
    });

    if (nextState === 'critical') {
      window.QuakeAlarm?.start?.({ peakG: sc.baseAmp, freqHz: sc.freq });
    } else {
      window.QuakeAlarm?.stop?.();
    }

    if (!options.silent) {
      appendLog(sc.logLabel, sc.freq, sc.baseAmp, nextState, sc.logAction);
    }
  }

  function stepSignal(dt) {
    simTime += dt;
    const sc = SCENARIOS[currentScenario];
    let x = 0, y = 0, z = 0;

    if (currentScenario === 'calm') {
      x = Math.sin(simTime * 2.4) * 0.006 + (Math.random() - 0.5) * 0.008;
      y = Math.cos(simTime * 1.8) * 0.005 + (Math.random() - 0.5) * 0.008;
      z = Math.sin(simTime * 3.1) * 0.007 + (Math.random() - 0.5) * 0.01;
    } else if (currentScenario === 'noise') {
      const cycle = simTime % 2.4;
      const env = cycle < 0.28 ? Math.sin((cycle / 0.28) * Math.PI) : 0.06;
      const hf = Math.sin(simTime * 68) * sc.noiseAmp * env;
      x = hf * 0.65 + (Math.random() - 0.5) * 0.014;
      y = Math.cos(simTime * 54) * sc.noiseAmp * 0.5 * env + (Math.random() - 0.5) * 0.014;
      z = hf + (Math.random() - 0.5) * 0.018;
    } else if (currentScenario === 'tremor') {
      const mod = 0.78 + 0.28 * Math.sin(simTime * 2.2);
      x = Math.sin(simTime * 15) * sc.baseAmp * 0.72 * mod + (Math.random() - 0.5) * 0.018;
      y = Math.cos(simTime * 13.4) * sc.baseAmp * 0.62 * mod + (Math.random() - 0.5) * 0.018;
      z = Math.sin(simTime * 16.8) * sc.baseAmp * mod + (Math.random() - 0.5) * 0.022;
    } else {
      const mod = 0.8 + 0.3 * Math.sin(simTime * 4.5);
      x = (Math.sin(simTime * 28) * 0.65 + Math.sin(simTime * 11) * 0.35) * sc.baseAmp * 0.88 * mod + (Math.random() - 0.5) * 0.04;
      y = (Math.cos(simTime * 25) * 0.6 + Math.sin(simTime * 15) * 0.4) * sc.baseAmp * 0.82 * mod + (Math.random() - 0.5) * 0.04;
      z = (Math.sin(simTime * 33) * 0.7 + Math.cos(simTime * 13) * 0.3) * sc.baseAmp * mod + (Math.random() - 0.5) * 0.05;
    }

    xBuf.copyWithin(0, 1);
    yBuf.copyWithin(0, 1);
    zBuf.copyWithin(0, 1);
    xBuf[HISTORY_LEN - 1] = x;
    yBuf[HISTORY_LEN - 1] = y;
    zBuf[HISTORY_LEN - 1] = z;

    for (let i = 0; i < bins.length; i++) {
      let target = 0.04 + Math.random() * 0.05;
      const dist = Math.abs(i - sc.spectrumPeakBin);
      if (currentScenario === 'calm') {
        target = i < 3 ? 0.08 + Math.random() * 0.05 : 0.025 + Math.random() * 0.025;
      } else if (currentScenario === 'noise') {
        target = dist <= 3 ? 0.78 * Math.exp(-dist * 0.55) + Math.random() * 0.14 : 0.04 + Math.random() * 0.04;
      } else if (currentScenario === 'tremor') {
        target = dist <= 2 ? 0.62 * Math.exp(-dist * 0.65) + Math.random() * 0.1 : 0.05 + Math.random() * 0.04;
      } else {
        target = (i >= 1 && i <= 10) ? (0.92 * Math.exp(-dist * 0.32) + Math.random() * 0.12) : 0.12 + Math.random() * 0.06;
      }
      bins[i] += (Math.min(1, target) - bins[i]) * 0.18;
    }

    const peakG = Math.max(Math.abs(x), Math.abs(y), Math.abs(z), sc.baseAmp * 0.86);
    window.QuakeState.updateTelemetry({
      accelX: Number(x.toFixed(3)),
      accelY: Number(y.toFixed(3)),
      accelZ: Number(z.toFixed(3)),
      peakG: Number(peakG.toFixed(3)),
      freqHz: sc.freq,
    });

    if (simTime - lastKpiUpdate > 0.16) {
      lastKpiUpdate = simTime;
      const st = window.QuakeState.get();
      const meta = window.QuakeState.getMeta(st.alertState);
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('kpi-peak', peakG.toFixed(3));
      set('kpi-freq', sc.freq.toFixed(1));
      set('kpi-band-sub', sc.freq >= 0.5 && sc.freq <= 10 ? 'Inside 0.5–10 Hz band' : 'Outside seismic band');
      set('kpi-mmi', sc.mmi);
      set('kpi-mmi-desc', sc.mmiDesc);
      set('kpi-status', meta.label);
      set('kpi-status-desc', meta.desc);
    }
  }

  function drawTwoFaces() {
    const p = palette();

    // Left Face: Sharp high-frequency footstep / door spike
    const nSize = resizeCanvas(noiseFaceCanvas, noiseFaceCtx);
    if (nSize.w > 0) {
      const { w, h } = nSize;
      noiseFaceCtx.clearRect(0, 0, w, h);

      noiseFaceCtx.strokeStyle = p.grid;
      noiseFaceCtx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (h / 4) * i;
        noiseFaceCtx.beginPath();
        noiseFaceCtx.moveTo(0, y);
        noiseFaceCtx.lineTo(w, y);
        noiseFaceCtx.stroke();
      }

      noiseFaceCtx.strokeStyle = p.noise;
      noiseFaceCtx.lineWidth = 1.6;
      noiseFaceCtx.beginPath();
      const mid = h * 0.52;
      for (let x = 0; x <= w; x += 2) {
        const t = x / w;
        const burst = Math.exp(-Math.pow((t - 0.34 - Math.sin(simTime * 0.5) * 0.04) * 26, 2));
        const burst2 = Math.exp(-Math.pow((t - 0.72) * 32, 2)) * 0.65;
        const y = mid + Math.sin(t * 170 + simTime * 16) * (h * 0.36) * (burst + burst2) + Math.sin(t * 45 + simTime * 3) * 2;
        if (x === 0) noiseFaceCtx.moveTo(x, y);
        else noiseFaceCtx.lineTo(x, y);
      }
      noiseFaceCtx.stroke();
    }

    // Right Face: Sustained 0.5–10 Hz seismic S-wave
    const qSize = resizeCanvas(quakeFaceCanvas, quakeFaceCtx);
    if (qSize.w > 0) {
      const { w, h } = qSize;
      quakeFaceCtx.clearRect(0, 0, w, h);

      quakeFaceCtx.strokeStyle = p.grid;
      quakeFaceCtx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (h / 4) * i;
        quakeFaceCtx.beginPath();
        quakeFaceCtx.moveTo(0, y);
        quakeFaceCtx.lineTo(w, y);
        quakeFaceCtx.stroke();
      }

      const mid = h * 0.52;
      quakeFaceCtx.strokeStyle = p.warn;
      quakeFaceCtx.lineWidth = 1.4;
      quakeFaceCtx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const t = x / w;
        const env = 0.25 + 0.75 * Math.sin(t * Math.PI);
        const y = mid + Math.sin(t * 26 - simTime * 6.5) * (h * 0.26) * env;
        if (x === 0) quakeFaceCtx.moveTo(x, y);
        else quakeFaceCtx.lineTo(x, y);
      }
      quakeFaceCtx.stroke();

      quakeFaceCtx.strokeStyle = p.crit;
      quakeFaceCtx.lineWidth = 2;
      quakeFaceCtx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const t = x / w;
        const env = 0.35 + 0.65 * Math.pow(Math.sin(t * Math.PI), 0.7);
        const y = mid + (Math.sin(t * 34 - simTime * 8.2) * 0.72 + Math.cos(t * 14 - simTime * 4) * 0.28) * (h * 0.38) * env;
        if (x === 0) quakeFaceCtx.moveTo(x, y);
        else quakeFaceCtx.lineTo(x, y);
      }
      quakeFaceCtx.stroke();
    }
  }

  function drawWaveform() {
    const size = resizeCanvas(waveCanvas, waveCtx);
    if (!size.w) return;
    const { w, h } = size;
    const p = palette();
    const padL = 42, padR = 12, padT = 14, padB = 20;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const mid = padT + ph / 2;
    const maxG = 0.52;

    waveCtx.clearRect(0, 0, w, h);

    // Gridlines
    waveCtx.strokeStyle = p.grid;
    waveCtx.lineWidth = 1;
    waveCtx.font = '10px "JetBrains Mono", monospace';
    waveCtx.fillStyle = p.text;
    [-0.4, -0.2, 0, 0.2, 0.4].forEach((val) => {
      const y = mid - (val / maxG) * (ph / 2);
      waveCtx.beginPath();
      waveCtx.moveTo(padL, y);
      waveCtx.lineTo(w - padR, y);
      waveCtx.stroke();
      waveCtx.fillText(`${val >= 0 ? '+' : ''}${val.toFixed(1)}`, 4, y + 3);
    });

    // Trigger threshold dashed lines
    const th = window.QuakeState.get().threshold;
    waveCtx.save();
    waveCtx.setLineDash([4, 5]);
    waveCtx.strokeStyle = p.crit;
    waveCtx.globalAlpha = 0.65;
    [th, -th].forEach((val) => {
      const y = mid - Math.max(-1, Math.min(1, val / maxG)) * (ph / 2);
      waveCtx.beginPath();
      waveCtx.moveTo(padL, y);
      waveCtx.lineTo(w - padR, y);
      waveCtx.stroke();
    });
    waveCtx.restore();

    const drawSeries = (buf, color) => {
      waveCtx.strokeStyle = color;
      waveCtx.lineWidth = 1.75;
      waveCtx.beginPath();
      for (let i = 0; i < HISTORY_LEN; i++) {
        const x = padL + (i / (HISTORY_LEN - 1)) * pw;
        const v = Math.max(-maxG, Math.min(maxG, buf[i]));
        const y = mid - (v / maxG) * (ph / 2);
        if (i === 0) waveCtx.moveTo(x, y);
        else waveCtx.lineTo(x, y);
      }
      waveCtx.stroke();
    };

    if (axisVisible.x) drawSeries(xBuf, p.x);
    if (axisVisible.y) drawSeries(yBuf, p.y);
    if (axisVisible.z) drawSeries(zBuf, p.z);
  }

  function drawSpectrum() {
    const size = resizeCanvas(specCanvas, specCtx);
    if (!size.w) return;
    const { w, h } = size;
    const p = palette();
    const padL = 16, padR = 12, padT = 22, padB = 26;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const barW = pw / bins.length;

    specCtx.clearRect(0, 0, w, h);

    // Highlight 0.5–10 Hz seismic danger band
    specCtx.fillStyle = p.bandFill;
    specCtx.fillRect(padL + barW * 0.5, padT, barW * 10, ph);

    specCtx.font = '10px "JetBrains Mono", monospace';
    specCtx.fillStyle = p.warn;
    specCtx.fillText('SEISMIC BAND (0.5–10 Hz)', padL + barW * 0.6, padT - 6);

    specCtx.strokeStyle = p.grid;
    specCtx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const y = padT + (ph / 4) * i;
      specCtx.beginPath();
      specCtx.moveTo(padL, y);
      specCtx.lineTo(w - padR, y);
      specCtx.stroke();
    }

    for (let i = 0; i < bins.length; i++) {
      const bh = Math.max(2, bins[i] * ph);
      const x = padL + i * barW + 2;
      const y = padT + ph - bh;
      const inBand = i >= 1 && i <= 10;

      if (currentScenario === 'quake' && inBand) specCtx.fillStyle = p.crit;
      else if (currentScenario === 'tremor' && inBand) specCtx.fillStyle = p.warn;
      else if (currentScenario === 'noise' && i >= 15) specCtx.fillStyle = p.x;
      else specCtx.fillStyle = inBand ? p.y : p.barIdle;

      specCtx.fillRect(x, y, Math.max(2, barW - 4), bh);
    }

    specCtx.fillStyle = p.text;
    [0, 5, 10, 15, 20, 24].forEach((hz) => {
      specCtx.fillText(`${hz}Hz`, Math.min(w - 30, padL + hz * barW), h - 8);
    });
  }

  let lastFrame = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
    lastFrame = now;
    stepSignal(dt);
    drawTwoFaces();
    drawWaveform();
    drawSpectrum();
    requestAnimationFrame(loop);
  }

  window.QuakeDashboard = {
    applyScenario,
    appendLog,
    resetToCalm() {
      applyScenario('calm');
    },
  };

  function init() {
    waveCanvas = document.getElementById('waveform-canvas');
    waveCtx = waveCanvas?.getContext('2d');
    specCanvas = document.getElementById('spectrum-canvas');
    specCtx = specCanvas?.getContext('2d');
    noiseFaceCanvas = document.getElementById('faceNoiseCanvas');
    noiseFaceCtx = noiseFaceCanvas?.getContext('2d');
    quakeFaceCanvas = document.getElementById('faceQuakeCanvas');
    quakeFaceCtx = quakeFaceCanvas?.getContext('2d');

    document.querySelectorAll('.scen-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyScenario(btn.dataset.scenario));
    });

    document.querySelectorAll('.axis-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const ax = chip.dataset.axis;
        axisVisible[ax] = !axisVisible[ax];
        chip.classList.toggle('is-on', axisVisible[ax]);
      });
    });

    const slider = document.getElementById('threshold-slider');
    const display = document.getElementById('threshold-display');
    slider?.addEventListener('input', () => {
      const v = Number(slider.value);
      window.QuakeState.setThreshold(v);
      if (display) display.textContent = thresholdLabel(v);

      const sc = SCENARIOS[currentScenario];
      const nextState = evaluateAlertState(sc.baseAmp, sc);
      if (nextState !== lastEvalState) {
        lastEvalState = nextState;
        window.QuakeState.setAlertState(nextState, { forceEmit: true });
        if (nextState === 'critical') {
          window.QuakeAlarm?.start?.({ peakG: sc.baseAmp, freqHz: sc.freq });
          appendLog('THRESHOLD', sc.freq, sc.baseAmp, 'critical', `Set to ${v.toFixed(2)} g`);
        } else {
          window.QuakeAlarm?.stop?.();
        }
      }
    });

    appendLog('BOOT', 0.4, 0.012, 'normal', 'Sensors calibrated');
    appendLog('FILTERED', 18.2, 0.088, 'filtered', 'Door slam ignored');

    requestAnimationFrame(loop);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
