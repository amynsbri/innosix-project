/* ============================================================================
   QuakeSense IoT — Live Seismograph, Hz Spectrum & Scenario Simulator
   Smooth 60 FPS DPR-scaled HTML5 Canvas instrumentation synced globally with
   the navbar pill, hero tape, 3D hardware OLED/LED ring, and alarm siren.
   ============================================================================ */

(function () {
  const SCENARIOS = {
    calm: {
      name: 'Calm / Baseline',
      baseAmp: 0.012,
      freq: 0.4,
      noiseAmp: 0.005,
      mmi: 'I',
      mmiDesc: 'Not felt',
      logLabel: 'BASELINE ACTIVE',
      logAction: 'Continuous monitoring',
      isNoiseSpike: false,
      spectrumPeakBin: 1,
    },
    noise: {
      name: 'Footstep / Truck',
      baseAmp: 0.025,
      freq: 17.8,
      noiseAmp: 0.09,
      mmi: 'II',
      mmiDesc: 'Local impulse (non-seismic)',
      logLabel: 'NOISE FILTERED',
      logAction: 'Spike >15 Hz rejected · Siren OFF',
      isNoiseSpike: true,
      spectrumPeakBin: 18,
    },
    tremor: {
      name: 'Minor Tremor (P-Wave)',
      baseAmp: 0.16,
      freq: 2.6,
      noiseAmp: 0.022,
      mmi: 'IV',
      mmiDesc: 'Light shaking indoors',
      logLabel: 'P-WAVE ADVISORY',
      logAction: 'Amber LED + dashboard warning',
      isNoiseSpike: false,
      spectrumPeakBin: 3,
    },
    quake: {
      name: 'Major Quake (S-Wave)',
      baseAmp: 0.41,
      freq: 5.4,
      noiseAmp: 0.048,
      mmi: 'VII',
      mmiDesc: 'Very strong shaking',
      logLabel: 'S-WAVE EARTHQUAKE',
      logAction: 'Siren ON · Gas relay SIM OFF · Push sent',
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

  let waveCanvas, waveCtx, specCanvas, specCtx, heroCanvas, heroCtx;

  function resizeCanvas(canvas, ctx) {
    if (!canvas) return { w: 0, h: 0 };
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(100, Math.round(rect.width * dpr));
    const targetH = Math.max(40, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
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
      <td class="mono" style="color:var(--text-muted)">${formatTime()}</td>
      <td><span class="event-badge event-badge--${level}">${typeText}</span></td>
      <td class="mono">${Number(hz).toFixed(1)} Hz</td>
      <td class="mono">${Number(gVal).toFixed(3)} g</td>
      <td style="color:var(--text-secondary)">${actionText}</td>
    `;
    tbody.prepend(tr);
    while (tbody.children.length > 18) {
      tbody.removeChild(tbody.lastChild);
    }
  }

  function thresholdLabel(val) {
    if (val <= 0.08) return `${val.toFixed(2)} g (High Sensitivity)`;
    if (val <= 0.20) return `${val.toFixed(2)} g (Balanced)`;
    if (val <= 0.32) return `${val.toFixed(2)} g (Moderate)`;
    return `${val.toFixed(2)} g (Strict)`;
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

    let x = 0;
    let y = 0;
    let z = 0;

    if (currentScenario === 'calm') {
      x = Math.sin(simTime * 2.5) * 0.005 + (Math.random() - 0.5) * 0.008;
      y = Math.cos(simTime * 1.9) * 0.004 + (Math.random() - 0.5) * 0.008;
      z = Math.sin(simTime * 3.1) * 0.006 + (Math.random() - 0.5) * 0.01;
    } else if (currentScenario === 'noise') {
      // Periodic sharp high-frequency footsteps / truck thud (< 1s bursts)
      const cycle = simTime % 2.4;
      const env = cycle < 0.28 ? Math.sin((cycle / 0.28) * Math.PI) : 0.06;
      const hf = Math.sin(simTime * 68) * sc.noiseAmp * env;
      x = hf * 0.65 + (Math.random() - 0.5) * 0.015;
      y = Math.cos(simTime * 54) * sc.noiseAmp * 0.5 * env + (Math.random() - 0.5) * 0.015;
      z = hf + (Math.random() - 0.5) * 0.02;
    } else if (currentScenario === 'tremor') {
      const mod = 0.78 + 0.28 * Math.sin(simTime * 2.2);
      x = Math.sin(simTime * 15) * sc.baseAmp * 0.72 * mod + (Math.random() - 0.5) * 0.018;
      y = Math.cos(simTime * 13.4) * sc.baseAmp * 0.62 * mod + (Math.random() - 0.5) * 0.018;
      z = Math.sin(simTime * 16.8) * sc.baseAmp * mod + (Math.random() - 0.5) * 0.022;
    } else {
      // Major multi-axis S-wave
      const mod = 0.8 + 0.3 * Math.sin(simTime * 4.5);
      x = (Math.sin(simTime * 28) * 0.65 + Math.sin(simTime * 11) * 0.35) * sc.baseAmp * 0.88 * mod + (Math.random() - 0.5) * 0.04;
      y = (Math.cos(simTime * 25) * 0.6 + Math.sin(simTime * 15) * 0.4) * sc.baseAmp * 0.82 * mod + (Math.random() - 0.5) * 0.04;
      z = (Math.sin(simTime * 33) * 0.7 + Math.cos(simTime * 13) * 0.3) * sc.baseAmp * mod + (Math.random() - 0.5) * 0.05;
    }

    // Shift rolling ring buffers
    xBuf.copyWithin(0, 1);
    yBuf.copyWithin(0, 1);
    zBuf.copyWithin(0, 1);
    xBuf[HISTORY_LEN - 1] = x;
    yBuf[HISTORY_LEN - 1] = y;
    zBuf[HISTORY_LEN - 1] = z;

    // Update simulated Hz spectrum (bins 0..24 Hz)
    for (let i = 0; i < bins.length; i++) {
      let target = 0.03 + Math.random() * 0.03;
      if (currentScenario === 'calm') {
        target = i < 2 ? 0.08 + Math.random() * 0.04 : 0.018 + Math.random() * 0.015;
      } else if (currentScenario === 'noise') {
        const dist = Math.abs(i - 18);
        target = dist < 4 ? Math.max(0.08, 0.88 - dist * 0.19) + Math.random() * 0.08 : 0.035 + Math.random() * 0.025;
      } else if (currentScenario === 'tremor') {
        const dist = Math.abs(i - 2.6);
        target = dist < 3 ? Math.max(0.1, 0.72 - dist * 0.22) + Math.random() * 0.06 : 0.05 + Math.random() * 0.03;
      } else {
        const dist = Math.abs(i - 5.4);
        target = dist < 4.2 ? Math.max(0.12, 0.96 - dist * 0.19) + Math.random() * 0.08 : 0.09 + Math.random() * 0.05;
      }
      bins[i] += (target - bins[i]) * 0.18;
    }

    // Throttle DOM KPI updates (~8 Hz for calm crisp legibility)
    const now = performance.now();
    if (now - lastKpiUpdate > 125) {
      lastKpiUpdate = now;
      const peak = Math.max(
        Math.abs(xBuf[HISTORY_LEN - 1]),
        Math.abs(yBuf[HISTORY_LEN - 1]),
        Math.abs(zBuf[HISTORY_LEN - 1]),
        sc.baseAmp * (0.94 + Math.random() * 0.1)
      );
      const jitterHz = sc.freq + (currentScenario === 'calm' ? 0 : (Math.random() - 0.5) * 0.3);
      const threshold = window.QuakeState.get().threshold;

      window.QuakeState.updateTelemetry({
        peakG: peak,
        freqHz: Math.max(0.2, jitterHz),
        accelX: x,
        accelY: y,
        accelZ: z,
      });

      const elG = document.getElementById('kpi-peak-g');
      const elSubG = document.getElementById('kpi-peak-sub');
      const elHz = document.getElementById('kpi-freq');
      const elBand = document.getElementById('kpi-band-sub');
      const elMmi = document.getElementById('kpi-mmi');
      const elMmiDesc = document.getElementById('kpi-mmi-desc');
      const elSt = document.getElementById('kpi-status');
      const elStDesc = document.getElementById('kpi-status-desc');
      const heroTapeReadout = document.getElementById('hero-tape-readout');

      if (elG) elG.textContent = peak.toFixed(3);
      if (elSubG) elSubG.textContent = `Threshold: ${threshold.toFixed(2)} g`;
      if (elHz) elHz.textContent = Math.max(0.2, jitterHz).toFixed(1);
      if (elBand) {
        const inBand = jitterHz >= 0.5 && jitterHz <= 10;
        elBand.textContent = inBand ? 'Inside 0.5–10 Hz seismic band' : 'Outside seismic band (noise)';
        elBand.style.color = inBand ? 'var(--sig-warn)' : 'var(--text-muted)';
      }
      if (elMmi) elMmi.textContent = sc.mmi;
      if (elMmiDesc) elMmiDesc.textContent = sc.mmiDesc;

      const meta = window.QuakeState.getMeta(window.QuakeState.get().alertState);
      if (elSt) elSt.textContent = meta.label;
      if (elStDesc) elStDesc.textContent = meta.desc;
      if (heroTapeReadout) heroTapeReadout.textContent = `${peak.toFixed(3)} g · ${Math.max(0.2, jitterHz).toFixed(1)} Hz`;
    }
  }

  function drawHeroTape() {
    if (!heroCanvas || !heroCtx) return;
    const { w, h } = resizeCanvas(heroCanvas, heroCtx);
    heroCtx.clearRect(0, 0, w, h);

    // Center hairline rule
    heroCtx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
    heroCtx.lineWidth = 1;
    heroCtx.beginPath();
    heroCtx.moveTo(0, h / 2);
    heroCtx.lineTo(w, h / 2);
    heroCtx.stroke();

    const alertSt = window.QuakeState.get().alertState;
    const lineColor =
      alertSt === 'critical' ? '#ef4444' :
      alertSt === 'advisory' ? '#f59e0b' :
      alertSt === 'filtered' ? '#38bdf8' : '#22c55e';

    const scale = (h * 0.44) / 0.48;
    heroCtx.strokeStyle = lineColor;
    heroCtx.lineWidth = 1.4;
    heroCtx.beginPath();
    for (let i = 0; i < HISTORY_LEN; i++) {
      const px = (i / (HISTORY_LEN - 1)) * w;
      const py = h / 2 - zBuf[i] * scale;
      if (i === 0) heroCtx.moveTo(px, py);
      else heroCtx.lineTo(px, py);
    }
    heroCtx.stroke();
  }

  function drawWaveform() {
    if (!waveCanvas || !waveCtx) return;
    const { w, h } = resizeCanvas(waveCanvas, waveCtx);
    waveCtx.clearRect(0, 0, w, h);

    const padL = 40;
    const padR = 10;
    const padT = 14;
    const padB = 22;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const midY = padT + plotH / 2;
    const maxG = 0.55;

    // Horizontal gridlines
    waveCtx.strokeStyle = 'rgba(226, 232, 240, 0.07)';
    waveCtx.lineWidth = 1;
    waveCtx.fillStyle = '#6c7888';
    waveCtx.font = '10px "JetBrains Mono", monospace';
    [-0.4, -0.2, 0, 0.2, 0.4].forEach((val) => {
      const y = midY - (val / maxG) * (plotH / 2);
      waveCtx.beginPath();
      waveCtx.moveTo(padL, y);
      waveCtx.lineTo(w - padR, y);
      waveCtx.stroke();
      waveCtx.fillText(`${val >= 0 ? '+' : ''}${val.toFixed(1)}`, 4, y + 3);
    });

    // Trigger threshold dashed lines (+th and -th)
    const th = window.QuakeState.get().threshold;
    waveCtx.save();
    waveCtx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
    waveCtx.setLineDash([4, 4]);
    [th, -th].forEach((val) => {
      const y = midY - (val / maxG) * (plotH / 2);
      waveCtx.beginPath();
      waveCtx.moveTo(padL, y);
      waveCtx.lineTo(w - padR, y);
      waveCtx.stroke();
    });
    waveCtx.restore();

    waveCtx.fillStyle = 'rgba(245, 158, 11, 0.85)';
    waveCtx.fillText(`TH ±${th.toFixed(2)}g`, w - 72, Math.max(12, midY - (th / maxG) * (plotH / 2) - 4));

    const drawSeries = (buf, color) => {
      waveCtx.strokeStyle = color;
      waveCtx.lineWidth = 1.5;
      waveCtx.beginPath();
      for (let i = 0; i < HISTORY_LEN; i++) {
        const px = padL + (i / (HISTORY_LEN - 1)) * plotW;
        const clamped = Math.max(-maxG, Math.min(maxG, buf[i]));
        const py = midY - (clamped / maxG) * (plotH / 2);
        if (i === 0) waveCtx.moveTo(px, py);
        else waveCtx.lineTo(px, py);
      }
      waveCtx.stroke();
    };

    if (axisVisible.x) drawSeries(xBuf, '#38bdf8');
    if (axisVisible.y) drawSeries(yBuf, '#a78bfa');
    if (axisVisible.z) drawSeries(zBuf, '#22c55e');

    // Bottom axis label
    waveCtx.fillStyle = '#6c7888';
    waveCtx.fillText('← 6s rolling window', padL, h - 6);
    waveCtx.fillText('NOW', w - 30, h - 6);
  }

  function drawSpectrum() {
    if (!specCanvas || !specCtx) return;
    const { w, h } = resizeCanvas(specCanvas, specCtx);
    specCtx.clearRect(0, 0, w, h);

    const padL = 10;
    const padR = 10;
    const padT = 22;
    const padB = 24;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const barW = plotW / bins.length;

    // Highlight 0.5–10 Hz seismic danger band (bins 1..10)
    const bandX = padL + 0.5 * barW;
    const bandW = 10 * barW;
    specCtx.fillStyle = 'rgba(245, 158, 11, 0.08)';
    specCtx.fillRect(bandX, padT, bandW, plotH);
    specCtx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    specCtx.lineWidth = 1;
    specCtx.strokeRect(bandX, padT, bandW, plotH);

    specCtx.fillStyle = 'rgba(245, 158, 11, 0.9)';
    specCtx.font = '10px "JetBrains Mono", monospace';
    specCtx.fillText('SEISMIC 0.5–10 Hz', bandX + 6, padT - 7);

    // Horizontal baseline ticks
    specCtx.strokeStyle = 'rgba(226, 232, 240, 0.06)';
    [0.25, 0.5, 0.75, 1].forEach((f) => {
      const y = padT + plotH * (1 - f);
      specCtx.beginPath();
      specCtx.moveTo(padL, y);
      specCtx.lineTo(w - padR, y);
      specCtx.stroke();
    });

    // Bars
    const alertSt = window.QuakeState.get().alertState;
    for (let i = 0; i < bins.length; i++) {
      const bh = Math.min(1, bins[i]) * plotH;
      const x = padL + i * barW + 2;
      const y = padT + plotH - bh;
      const inBand = i >= 1 && i <= 10;

      if (inBand) {
        specCtx.fillStyle = alertSt === 'critical' ? '#ef4444' : (alertSt === 'advisory' ? '#f59e0b' : 'rgba(34, 197, 94, 0.65)');
      } else {
        specCtx.fillStyle = currentScenario === 'noise' && i >= 15 && i <= 21 ? '#38bdf8' : 'rgba(148, 163, 184, 0.32)';
      }

      specCtx.fillRect(x, y, Math.max(2, barW - 4), bh);
    }

    // X-axis labels
    specCtx.fillStyle = '#6c7888';
    [0, 5, 10, 15, 20, 24].forEach((hz) => {
      const x = padL + hz * barW;
      specCtx.fillText(`${hz}Hz`, Math.min(w - 28, x), h - 6);
    });
  }

  let lastFrame = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
    lastFrame = now;
    stepSignal(dt);
    drawHeroTape();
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
    heroCanvas = document.getElementById('hero-tape-canvas');
    heroCtx = heroCanvas?.getContext('2d');

    // Scenario buttons
    document.querySelectorAll('.scen-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyScenario(btn.dataset.scenario);
      });
    });

    // Axis toggles
    document.querySelectorAll('.axis-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const ax = chip.dataset.axis;
        axisVisible[ax] = !axisVisible[ax];
        chip.classList.toggle('is-on', axisVisible[ax]);
      });
    });

    // Threshold sensitivity slider
    const slider = document.getElementById('threshold-slider');
    const display = document.getElementById('threshold-display');
    slider?.addEventListener('input', () => {
      const v = Number(slider.value);
      window.QuakeState.setThreshold(v);
      if (display) display.textContent = thresholdLabel(v);

      // Re-evaluate current scenario live against new threshold
      const sc = SCENARIOS[currentScenario];
      const nextState = evaluateAlertState(sc.baseAmp, sc);
      if (nextState !== lastEvalState) {
        lastEvalState = nextState;
        window.QuakeState.setAlertState(nextState, { forceEmit: true });
        if (nextState === 'critical') {
          window.QuakeAlarm?.start?.({ peakG: sc.baseAmp, freqHz: sc.freq });
          appendLog('THRESHOLD CROSSED', sc.freq, sc.baseAmp, 'critical', `Sensitivity set to ${v.toFixed(2)} g`);
        } else {
          window.QuakeAlarm?.stop?.();
        }
      }
    });

    // Seed initial clean log rows
    appendLog('SYSTEM BOOT', 0.4, 0.012, 'normal', 'MPU6050 + SW-420 calibrated');
    appendLog('NOISE FILTERED', 18.2, 0.088, 'filtered', 'Door slam rejected (>15 Hz)');

    requestAnimationFrame(loop);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
