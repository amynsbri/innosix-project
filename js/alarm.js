/* ============================================================================
   QuakeSense IoT — Web Audio Siren & Multi-Channel Alert UI
   Safety rule: AudioContext is created and started ONLY after a user clicks
   a simulation button or Test Alarm. Never auto-plays on page load.
   ============================================================================ */

(function () {
  let audioCtx = null;
  let sirenTimer = null;
  let isSounding = false;
  let muted = false;

  const MUTE_ICON_ON = `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>`;
  const MUTE_ICON_OFF = `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>`;

  function ensureAudioContext() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playSirenPulse() {
    if (muted || !isSounding) return;
    ensureAudioContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.linearRampToValueAtTime(1180, now + 0.36);
    osc.frequency.linearRampToValueAtTime(660, now + 0.72);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.075, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2100;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.78);
  }

  function updateMuteUI() {
    const navBtn = document.getElementById('nav-mute-btn');
    const navIcon = document.getElementById('nav-mute-icon');
    const labMute = document.getElementById('btn-mute-audio');
    const bannerMute = document.getElementById('banner-mute-btn');

    if (navBtn) navBtn.setAttribute('aria-pressed', String(muted));
    if (navIcon) navIcon.innerHTML = muted ? MUTE_ICON_OFF : MUTE_ICON_ON;
    if (labMute) {
      labMute.setAttribute('aria-pressed', String(muted));
      labMute.textContent = muted ? 'Unmute Sound' : 'Mute Sound';
    }
    if (bannerMute) {
      bannerMute.textContent = muted ? 'Unmute Audio' : 'Mute Audio';
    }
  }

  function formatNow() {
    return new Date().toLocaleTimeString('en-GB', { hour12: false });
  }

  function showAlertUI(stats = {}) {
    const banner = document.getElementById('alert-banner');
    const bannerStats = document.getElementById('alert-banner-stats');
    const toast = document.getElementById('mobile-toast');
    const toastTime = document.getElementById('toast-time');
    const toastG = document.getElementById('toast-g');
    const toastHz = document.getElementById('toast-hz');
    const toastAction = document.getElementById('toast-action');
    const toastMsg = document.getElementById('toast-msg');

    const gVal = typeof stats.peakG === 'number' ? stats.peakG : 0.42;
    const hzVal = typeof stats.freqHz === 'number' ? stats.freqHz : 5.4;

    if (bannerStats) {
      bannerStats.textContent = `Peak ${gVal.toFixed(3)} g · ${hzVal.toFixed(1)} Hz`;
    }
    banner?.classList.add('is-visible');

    if (toastTime) toastTime.textContent = formatNow();
    if (toastG) toastG.textContent = `${gVal.toFixed(3)} g`;
    if (toastHz) toastHz.textContent = `${hzVal.toFixed(1)} Hz`;
    if (toastAction) toastAction.textContent = muted ? 'Muted' : 'Siren ON';
    if (toastMsg) {
      toastMsg.textContent = stats.manualTest
        ? 'Manual alarm test active. Local piezo siren and push notifications are operating normally.'
        : 'Sustained S-wave detected in 0.5–10 Hz band. Move away from glass and Drop, Cover, and Hold On.';
    }
    toast?.classList.add('is-visible');
  }

  function hideAlertUI() {
    document.getElementById('alert-banner')?.classList.remove('is-visible');
    document.getElementById('mobile-toast')?.classList.remove('is-visible');
  }

  function startAlarm(stats = {}) {
    isSounding = true;
    if (!muted) {
      ensureAudioContext();
      playSirenPulse();
    }
    if (!sirenTimer) {
      sirenTimer = setInterval(playSirenPulse, 860);
    }
    showAlertUI(stats);
  }

  function stopAlarm() {
    isSounding = false;
    if (sirenTimer) {
      clearInterval(sirenTimer);
      sirenTimer = null;
    }
    hideAlertUI();
  }

  function toggleMute() {
    muted = !muted;
    window.QuakeState?.setMuted(muted);
    updateMuteUI();
    const toastAction = document.getElementById('toast-action');
    if (isSounding && toastAction) {
      toastAction.textContent = muted ? 'Muted' : 'Siren ON';
    }
    if (!muted && isSounding) {
      playSirenPulse();
    }
  }

  window.QuakeAlarm = {
    start: startAlarm,
    stop: stopAlarm,
    toggleMute,
    isMuted: () => muted,
    isSounding: () => isSounding,
  };

  function init() {
    updateMuteUI();

    document.getElementById('nav-mute-btn')?.addEventListener('click', toggleMute);
    document.getElementById('btn-mute-audio')?.addEventListener('click', toggleMute);
    document.getElementById('banner-mute-btn')?.addEventListener('click', toggleMute);

    const dismissToast = () => {
      document.getElementById('mobile-toast')?.classList.remove('is-visible');
    };
    document.getElementById('toast-dismiss-btn')?.addEventListener('click', dismissToast);
    document.getElementById('toast-safe-btn')?.addEventListener('click', () => {
      window.QuakeDashboard?.appendLog?.('USER CHECK-IN', 0, 0, 'normal', 'Marked "I\'m Safe" via preview');
      dismissToast();
    });

    const resetAll = () => {
      stopAlarm();
      window.QuakeDashboard?.resetToCalm?.();
    };
    document.getElementById('banner-reset-btn')?.addEventListener('click', resetAll);
    document.getElementById('btn-reset-alarm')?.addEventListener('click', resetAll);

    document.getElementById('btn-test-alarm')?.addEventListener('click', () => {
      window.QuakeState?.setAlertState('critical', { peakG: 0.38, freqHz: 5.2, alarmManualTest: true, forceEmit: true });
      startAlarm({ peakG: 0.38, freqHz: 5.2, manualTest: true });
      window.QuakeDashboard?.appendLog?.('MANUAL ALARM TEST', 5.2, 0.38, 'critical', 'Siren & push preview triggered');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
