/* ============================================================================
   INNOSIX — QuakeSense IoT 3D Hardware Scene (Classic Global THREE r147)
   Features:
   - Sculpted beveled QuakeSense QS-01 hardware node (works on file:// & http://)
   - Printed board silkscreens (MPU6050, SW-420, ESP32, TP4056, 18650, PIEZO)
   - Live 3D-projected floating component labels (clickable to isolate)
   - True per-part isolation transparency (selected = solid, others = ghosted)
   - Pixel-accurate framing inside #labPreviewSlot when viewing Live Lab
   ============================================================================ */

(function () {
  if (typeof window.THREE === 'undefined') {
    const fb = document.getElementById('scene-fallback');
    if (fb) {
      fb.textContent = '3D engine requires an internet connection to load Three.js. All component descriptions and the live lab remain interactive.';
      fb.classList.add('is-shown');
    }
    return;
  }

  const THREE = window.THREE;

  const STATE_HEX = {
    normal: 0x3f6f58,
    filtered: 0x7b838c,
    advisory: 0xd18224,
    critical: 0xd13c30,
  };

  function createBeveledBox(w, h, d, radius, bevel) {
    const r = Math.min(radius || 0.08, w * 0.4, d * 0.4);
    const bv = Math.min(bevel || 0.03, h * 0.35);
    const hw = w / 2 - bv;
    const hd = d / 2 - bv;

    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hd);
    shape.lineTo(hw - r, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    shape.lineTo(hw, hd - r);
    shape.quadraticCurveTo(hw, hd, hw - r, hd);
    shape.lineTo(-hw + r, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    shape.lineTo(-hw, -hd + r);
    shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

    const depth = Math.max(0.01, h - bv * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: bv,
      bevelThickness: bv,
      curveSegments: 10,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -h / 2, 0);
    geo.computeVertexNormals();
    return geo;
  }

  function createStudioEnv(renderer) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, '#f8efe2');
    grad.addColorStop(0.28, '#cfc6ba');
    grad.addColorStop(0.52, '#5a524a');
    grad.addColorStop(0.75, '#2b2622');
    grad.addColorStop(1.0, '#181512');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(255, 245, 228, 0.85)';
    ctx.fillRect(36, 18, 66, 22);
    ctx.fillStyle = 'rgba(184, 112, 47, 0.55)';
    ctx.fillRect(166, 30, 56, 26);

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromEquirectangular(tex);
    tex.dispose();
    pmrem.dispose();
    return rt.texture;
  }

  function makeBoardTexture(bg, title, sub, accent) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 192);

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 236, 172);

    // Subtle header strip
    ctx.fillStyle = accent || '#d4aa63';
    ctx.fillRect(18, 20, 220, 8);

    ctx.fillStyle = '#f7f3ec';
    ctx.font = '700 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(title, 128, 108);

    if (sub) {
      ctx.font = '500 18px monospace';
      ctx.fillStyle = 'rgba(247,243,236,0.78)';
      ctx.fillText(sub, 128, 144);
    }

    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function makePcbTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 384;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#142622';
    ctx.fillRect(0, 0, 512, 384);

    ctx.strokeStyle = 'rgba(210, 168, 102, 0.42)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 16; i++) {
      const y = 38 + i * 20;
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(148 + (i % 4) * 26, y);
      ctx.lineTo(182 + (i % 4) * 26, y + (i % 2 === 0 ? 12 : -12));
      ctx.lineTo(482, y + (i % 2 === 0 ? 12 : -12));
      ctx.stroke();
    }

    ctx.fillStyle = '#d4aa63';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.arc(36 + i * 33, 24, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(36 + i * 33, 360, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(243, 237, 226, 0.88)';
    ctx.font = '600 20px monospace';
    ctx.fillText('INNOSIX · QS-01 REV 2', 36, 70);
    ctx.font = '400 13px monospace';
    ctx.fillStyle = 'rgba(243, 237, 226, 0.58)';
    ctx.fillText('ESP32 / MPU6050 / SW-420', 36, 94);

    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function makeShieldTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c4c7cb';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let y = 0; y < 256; y += 3) ctx.fillRect(0, y, 256, 1);
    ctx.strokeStyle = 'rgba(35,38,42,0.38)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 220, 220);
    ctx.fillStyle = '#25282c';
    ctx.font = '700 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ESP32', 128, 114);
    ctx.font = '600 17px monospace';
    ctx.fillText('WROOM-32', 128, 146);
    ctx.font = '400 13px monospace';
    ctx.fillStyle = '#4e5359';
    ctx.fillText('2.4 GHz · BLE', 128, 178);

    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeOledCanvas() {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 176;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    const wave = new Array(32).fill(0);

    function render(state, time) {
      const hz = typeof state.freqHz === 'number' ? state.freqHz : 0.4;
      const g = typeof state.peakG === 'number' ? state.peakG : 0.012;
      const alert = state.alertState || 'normal';

      wave.shift();
      const amp = alert === 'critical' ? 1 : (alert === 'advisory' ? 0.55 : (alert === 'filtered' ? 0.36 : 0.1));
      wave.push(Math.sin(time * (alert === 'filtered' ? 18 : 6.5)) * amp + (Math.random() - 0.5) * amp * 0.35);

      ctx.fillStyle = '#0c0c0e';
      ctx.fillRect(0, 0, c.width, c.height);

      const accent = alert === 'critical' ? '#f05548' : (alert === 'advisory' ? '#eda03a' : (alert === 'filtered' ? '#a0aab4' : '#65c493'));
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, c.width, 6);

      ctx.fillStyle = 'rgba(243, 237, 226, 0.8)';
      ctx.font = '600 17px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('INNOSIX · QS-01', 16, 34);

      ctx.fillStyle = accent;
      ctx.textAlign = 'right';
      ctx.fillText('● ' + alert.toUpperCase(), 304, 34);

      ctx.fillStyle = '#f8f3ea';
      ctx.textAlign = 'left';
      ctx.font = '600 46px monospace';
      ctx.fillText(hz.toFixed(1), 16, 94);
      ctx.font = '400 18px monospace';
      ctx.fillStyle = 'rgba(243, 237, 226, 0.65)';
      ctx.fillText('Hz', 114, 94);

      ctx.textAlign = 'right';
      ctx.font = '600 25px monospace';
      ctx.fillStyle = '#f8f3ea';
      ctx.fillText(g.toFixed(3) + ' g', 304, 88);

      ctx.strokeStyle = 'rgba(243, 237, 226, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(16, 140);
      ctx.lineTo(304, 140);
      ctx.stroke();

      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < wave.length; i++) {
        const x = 16 + (i / (wave.length - 1)) * 288;
        const y = 140 + wave[i] * 24;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      tex.needsUpdate = true;
    }

    render({ freqHz: 0.4, peakG: 0.012, alertState: 'normal' }, 0);
    return { texture: tex, render };
  }

  function init() {
    const host = document.getElementById('scene');
    if (!host) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (err) {
      const fb = document.getElementById('scene-fallback');
      if (fb) fb.classList.add('is-shown');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    try {
      scene.environment = createStudioEnv(renderer);
    } catch (_) {}

    const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 2.2, 7.2);

    // Studio Lighting
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0x3b3530, 1.15);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff0d8, 2.4);
    keyLight.position.set(5.5, 9.0, 6.2);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xb8702f, 1.55);
    rimLight.position.set(-6.0, 4.0, -5.0);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0xbfd4e8, 0.85);
    fillLight.position.set(-4.5, 2.0, 5.5);
    scene.add(fillLight);

    // Analytic Seismic Wave Shader Surface
    const terrainGeo = new THREE.PlaneGeometry(16, 16, 72, 72);
    terrainGeo.rotateX(-Math.PI / 2);

    const terrainUniforms = {
      uTime: { value: 0 },
      uAmp: { value: 0.025 },
      uFreq: { value: 1.9 },
      uColor: { value: new THREE.Color(0x6e5f4b) },
      uAccent: { value: new THREE.Color(0xb8702f) },
      uOpacity: { value: 0.42 },
    };

    const terrainMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: terrainUniforms,
      vertexShader: [
        'uniform float uTime;',
        'uniform float uAmp;',
        'uniform float uFreq;',
        'varying float vDist;',
        'varying float vWave;',
        'void main() {',
        '  vec3 p = position;',
        '  float d = length(p.xz);',
        '  float env = smoothstep(1.2, 2.3, d) * (1.0 - smoothstep(4.2, 7.8, d));',
        '  float w = sin(d * 3.0 - uTime * uFreq) * uAmp * env;',
        '  float topo = (sin(p.x * 0.9) * cos(p.z * 0.9) * 0.14) * env;',
        '  p.y += w + topo;',
        '  vDist = d;',
        '  vWave = sin(d * 3.0 - uTime * uFreq) * 0.5 + 0.5;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uColor;',
        'uniform vec3 uAccent;',
        'uniform float uAmp;',
        'uniform float uOpacity;',
        'varying float vDist;',
        'varying float vWave;',
        'void main() {',
        '  float grid = abs(fract(vDist * 1.4) - 0.5);',
        '  float ring = 1.0 - smoothstep(0.02, 0.085, grid);',
        '  float pulse = smoothstep(0.86, 1.0, vWave);',
        '  float fade = smoothstep(1.15, 2.0, vDist) * (1.0 - smoothstep(4.2, 7.8, vDist));',
        '  vec3 col = mix(uColor, uAccent, pulse * clamp(0.45 + uAmp * 3.5, 0.0, 1.0));',
        '  float alpha = (ring * 0.55 + pulse * clamp(0.08 + uAmp * 1.1, 0.0, 0.7)) * fade * uOpacity;',
        '  if (alpha < 0.01) discard;',
        '  gl_FragColor = vec4(col, alpha);',
        '}'
      ].join('\n'),
    });

    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.position.y = -1.2;
    scene.add(terrain);

    const datumGroup = new THREE.Group();
    datumGroup.position.y = -1.12;
    [1.82, 2.38, 3.0].forEach(function (r, idx) {
      const g = new THREE.RingGeometry(r - 0.012, r + 0.012, 96);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0xb8702f : 0x7b7266,
        transparent: true,
        opacity: 0.36 - idx * 0.09,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      datumGroup.add(new THREE.Mesh(g, m));
    });
    scene.add(datumGroup);

    // =======================================================================
    // Per-Component Material Registry for True Isolation Transparency
    // Groups: base (-1, always dims when isolating), 0 shell, 1 oled,
    //         2 esp32, 3 mpu, 4 sw420, 5 power (battery + tp4056 + buzzer)
    // =======================================================================
    const matRegistry = []; // { mat, groupIdx, baseOpacity, curOpacity }

    function regMat(mat, groupIdx, baseOpacity) {
      mat.transparent = true;
      const op = baseOpacity !== undefined ? baseOpacity : 1.0;
      mat.opacity = op;
      matRegistry.push({ mat: mat, groupIdx: groupIdx, baseOpacity: op, curOpacity: op });
      return mat;
    }

    function mkStd(opts, groupIdx, baseOp) {
      return regMat(new THREE.MeshStandardMaterial(opts), groupIdx, baseOp);
    }

    function mkPhys(opts, groupIdx, baseOp) {
      return regMat(new THREE.MeshPhysicalMaterial(opts), groupIdx, baseOp);
    }

    // Scene Graph
    const worldRoot = new THREE.Group();
    scene.add(worldRoot);
    const nodeGroup = new THREE.Group();
    worldRoot.add(nodeGroup);

    const layers = {
      base: new THREE.Group(),
      power: new THREE.Group(),
      sensors: new THREE.Group(),
      pcb: new THREE.Group(),
      oled: new THREE.Group(),
      lid: new THREE.Group(),
    };
    Object.keys(layers).forEach(function (k) { nodeGroup.add(layers[k]); });

    // --- Base Chassis (group -1: dims when isolating any part) ---
    const baseMat = mkStd({ color: 0x24211e, roughness: 0.42, metalness: 0.62 }, -1, 1);
    const baseBrassMat = mkStd({ color: 0xc99c54, roughness: 0.24, metalness: 0.92 }, -1, 1);
    const baseRubberMat = mkStd({ color: 0x161514, roughness: 0.86, metalness: 0.06 }, -1, 1);

    const basePlate = new THREE.Mesh(createBeveledBox(2.92, 0.26, 2.12, 0.16, 0.045), baseMat);
    basePlate.position.y = -0.32;
    layers.base.add(basePlate);

    [-1.62, 1.62].forEach(function (x) {
      const ear = new THREE.Mesh(createBeveledBox(0.46, 0.12, 0.96, 0.1, 0.025), baseMat);
      ear.position.set(x, -0.37, 0);
      layers.base.add(ear);
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.14, 24), baseBrassMat);
      hole.position.set(x + (x > 0 ? 0.05 : -0.05), -0.37, 0);
      layers.base.add(hole);
    });

    [[-1.12, -0.78], [1.12, -0.78], [-1.12, 0.78], [1.12, 0.78]].forEach(function (pt) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.09, 20), baseRubberMat);
      foot.position.set(pt[0], -0.49, pt[1]);
      layers.base.add(foot);
      const standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.44, 6), baseBrassMat);
      standoff.position.set(pt[0], -0.02, pt[1]);
      layers.base.add(standoff);
    });

    // --- Group 0: Outer Sealed Mid-Skirt (closes the gap between base & lid!) ---
    // Built as 4 beveled perimeter walls attached to layers.lid so when assembled
    // the entire enclosure (including around the buzzer) is fully sealed, and
    // when exploded the entire housing shell lifts cleanly off the electronics.
    const skirtMat = mkPhys({
      color: 0x2b2724,
      roughness: 0.38,
      metalness: 0.46,
      clearcoat: 0.25,
      clearcoatRoughness: 0.38,
    }, 0, 1);

    const skirtFront = new THREE.Mesh(createBeveledBox(2.92, 0.46, 0.14, 0.06, 0.02), skirtMat);
    skirtFront.position.set(0, -0.01, 0.99);
    layers.lid.add(skirtFront);

    const skirtBack = new THREE.Mesh(createBeveledBox(2.92, 0.46, 0.14, 0.06, 0.02), skirtMat);
    skirtBack.position.set(0, -0.01, -0.99);
    layers.lid.add(skirtBack);

    const skirtLeft = new THREE.Mesh(createBeveledBox(0.14, 0.46, 2.08, 0.06, 0.02), skirtMat);
    skirtLeft.position.set(-1.39, -0.01, 0);
    layers.lid.add(skirtLeft);

    const skirtRight = new THREE.Mesh(createBeveledBox(0.14, 0.46, 2.08, 0.06, 0.02), skirtMat);
    skirtRight.position.set(1.39, -0.01, 0);
    layers.lid.add(skirtRight);

    // Side audio louver slots directly over the piezo buzzer on right wall
    for (let v = 0; v < 4; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.44), baseRubberMat);
      vent.position.set(1.462, -0.06 + v * 0.068, -0.44);
      layers.lid.add(vent);
    }

    // --- Group 5: Power & Acoustic (18650 Battery, TP4056, Covered Piezo Buzzer) ---
    const pwrBattMat = mkStd({ color: 0xb05f28, roughness: 0.3, metalness: 0.28 }, 5, 1);
    const pwrSteelMat = mkStd({ color: 0xcbd0d6, roughness: 0.26, metalness: 0.88 }, 5, 1);
    const pwrBrassMat = mkStd({ color: 0xc99c54, roughness: 0.24, metalness: 0.92 }, 5, 1);
    const pwrDarkMat = mkStd({ color: 0x161514, roughness: 0.84, metalness: 0.06 }, 5, 1);
    const tpBoardMat = mkStd({ map: makeBoardTexture('#174870', 'TP4056', 'USB-C 5V', '#d4aa63'), roughness: 0.4, metalness: 0.15 }, 5, 1);

    const battery = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.58, 32), pwrBattMat);
    battery.rotation.z = Math.PI / 2;
    battery.position.set(-0.36, -0.02, 0.48);
    layers.power.add(battery);

    [-1.16, 0.44].forEach(function (x) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 24), pwrSteelMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(x, -0.02, 0.48);
      layers.power.add(cap);
    });

    // Subtle label plaque on top of 18650 battery
    const battLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.26),
      regMat(new THREE.MeshBasicMaterial({ map: makeBoardTexture('#944b1e', '18650 · 3.7V', '2600 mAh', '#f3ede2'), side: THREE.DoubleSide }), 5, 1)
    );
    battLabel.rotation.x = -Math.PI / 2;
    battLabel.position.set(-0.36, 0.205, 0.48);
    layers.power.add(battLabel);

    const tpBoard = new THREE.Mesh(createBeveledBox(0.7, 0.055, 0.48, 0.04, 0.01), tpBoardMat);
    tpBoard.position.set(0.86, -0.08, 0.52);
    layers.power.add(tpBoard);

    const usbcPower = new THREE.Mesh(createBeveledBox(0.2, 0.095, 0.25, 0.03, 0.015), pwrSteelMat);
    usbcPower.position.set(1.18, -0.02, 0.52);
    layers.power.add(usbcPower);

    const buzzer = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.28, 32), pwrDarkMat);
    buzzer.position.set(0.76, -0.02, -0.44);
    layers.power.add(buzzer);

    // Sealed buzzer protective collar & acoustic grille cap
    const buzzerCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.33, 0.08, 32), pwrSteelMat);
    buzzerCollar.position.set(0.76, 0.095, -0.44);
    layers.power.add(buzzerCollar);

    const buzzerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.045, 32), pwrDarkMat);
    buzzerCap.position.set(0.76, 0.145, -0.44);
    layers.power.add(buzzerCap);

    const buzzerRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 12, 32), pwrBrassMat);
    buzzerRing.rotation.x = Math.PI / 2;
    buzzerRing.position.set(0.76, 0.17, -0.44);
    layers.power.add(buzzerRing);

    const buzzerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 20), pwrSteelMat);
    buzzerCore.position.set(0.76, 0.168, -0.44);
    layers.power.add(buzzerCore);

    // --- Group 3: MPU6050 3-Axis IMU Sensor Board ---
    const mpuBoardMat = mkStd({ map: makeBoardTexture('#175080', 'MPU6050', '3-AXIS IMU', '#65c493'), roughness: 0.36, metalness: 0.16 }, 3, 1);
    const mpuDarkMat = mkStd({ color: 0x151618, roughness: 0.65, metalness: 0.2 }, 3, 1);
    const mpuBrassMat = mkStd({ color: 0xd4aa63, roughness: 0.22, metalness: 0.9 }, 3, 1);

    const mpuAnchor = new THREE.Group();
    mpuAnchor.position.set(-0.56, 0.09, -0.44);
    layers.sensors.add(mpuAnchor);

    const mpuBoard = new THREE.Mesh(createBeveledBox(0.74, 0.06, 0.56, 0.04, 0.012), mpuBoardMat);
    mpuAnchor.add(mpuBoard);

    const mpuChip = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.055, 0.21), mpuDarkMat);
    mpuChip.position.set(0, 0.055, 0.02);
    mpuAnchor.add(mpuChip);

    const mpuDot = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.018, 12), mpuBrassMat);
    mpuDot.position.set(-0.07, 0.082, -0.05);
    mpuAnchor.add(mpuDot);

    // --- Group 4: SW-420 Vibration Switch Board ---
    const swBoardMat = mkStd({ map: makeBoardTexture('#1a4a78', 'SW-420', 'VIB GATE', '#e59a38'), roughness: 0.36, metalness: 0.16 }, 4, 1);
    const swPotMat = mkStd({ color: 0x2b6cb0, roughness: 0.34, metalness: 0.15 }, 4, 1);
    const swSteelMat = mkStd({ color: 0xd0d4da, roughness: 0.24, metalness: 0.9 }, 4, 1);
    const swBrassMat = mkStd({ color: 0xd4aa63, roughness: 0.22, metalness: 0.9 }, 4, 1);

    const swAnchor = new THREE.Group();
    swAnchor.position.set(0.22, 0.09, -0.44);
    layers.sensors.add(swAnchor);

    const swBoard = new THREE.Mesh(createBeveledBox(0.78, 0.06, 0.44, 0.04, 0.012), swBoardMat);
    swAnchor.add(swBoard);

    const swPot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), swPotMat);
    swPot.position.set(-0.1, 0.1, 0);
    swAnchor.add(swPot);

    const swScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16), swBrassMat);
    swScrew.position.set(-0.1, 0.19, 0);
    swAnchor.add(swScrew);

    const swSpring = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 20), swSteelMat);
    swSpring.rotation.z = Math.PI / 2;
    swSpring.position.set(0.18, 0.095, 0);
    swAnchor.add(swSpring);

    // --- Group 2: Main ESP32-WROOM PCB & Antenna ---
    const mainPcbMat = mkStd({ map: makePcbTexture(), roughness: 0.42, metalness: 0.22 }, 2, 1);
    const shieldMat = mkStd({ map: makeShieldTexture(), roughness: 0.24, metalness: 0.86 }, 2, 1);
    const espDarkMat = mkStd({ color: 0x161514, roughness: 0.82, metalness: 0.08 }, 2, 1);
    const espBrassMat = mkStd({ color: 0xc99c54, roughness: 0.24, metalness: 0.92 }, 2, 1);
    const espSteelMat = mkStd({ color: 0xcbd0d6, roughness: 0.26, metalness: 0.88 }, 2, 1);

    const mainPcb = new THREE.Mesh(createBeveledBox(2.42, 0.065, 1.58, 0.08, 0.012), mainPcbMat);
    mainPcb.position.y = 0.22;
    layers.pcb.add(mainPcb);

    const espShield = new THREE.Mesh(createBeveledBox(0.8, 0.14, 0.7, 0.05, 0.015), shieldMat);
    espShield.position.set(-0.28, 0.32, 0.02);
    layers.pcb.add(espShield);

    [-0.62, 0.62].forEach(function (z) {
      const hdr = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.09, 0.08), espDarkMat);
      hdr.position.set(0, 0.28, z);
      layers.pcb.add(hdr);
      for (let i = 0; i < 12; i++) {
        const pin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.032), espBrassMat);
        pin.position.set(-0.82 + i * 0.15, 0.31, z);
        layers.pcb.add(pin);
      }
    });

    const usbcMain = new THREE.Mesh(createBeveledBox(0.22, 0.1, 0.28, 0.03, 0.015), espSteelMat);
    usbcMain.position.set(-1.18, 0.29, 0.02);
    layers.pcb.add(usbcMain);

    const antCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.15, 18), espBrassMat);
    antCollar.rotation.x = Math.PI / 2;
    antCollar.position.set(-0.9, 0.3, -0.94);
    layers.pcb.add(antCollar);

    const antRod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.08, 20), espDarkMat);
    antRod.position.set(-0.9, 0.79, -0.98);
    layers.pcb.add(antRod);

    const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 12), espBrassMat);
    antTip.position.set(-0.9, 1.33, -0.98);
    layers.pcb.add(antTip);

    // --- Group 1: 0.96" Live OLED Display (Mounted cleanly ON TOP of shell) ---
    const oled = makeOledCanvas();
    const oledBezelMat = mkStd({ color: 0x161514, roughness: 0.62, metalness: 0.2 }, 1, 1);
    const oledRimMat = mkStd({ color: 0xc99c54, roughness: 0.26, metalness: 0.9 }, 1, 1);
    const oledScrMat = regMat(new THREE.MeshBasicMaterial({ map: oled.texture }), 1, 1);

    const oledAnchor = new THREE.Group();
    oledAnchor.position.set(0.46, 0.68, 0.0);
    layers.oled.add(oledAnchor);

    // Brushed bronze collar framing the exterior OLED display
    const oledRim = new THREE.Mesh(createBeveledBox(1.36, 0.045, 0.84, 0.07, 0.012), oledRimMat);
    oledRim.position.y = -0.012;
    oledAnchor.add(oledRim);

    const oledBezel = new THREE.Mesh(createBeveledBox(1.28, 0.08, 0.76, 0.05, 0.014), oledBezelMat);
    oledBezel.position.y = 0.015;
    oledAnchor.add(oledBezel);

    const oledScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.61), oledScrMat);
    oledScreen.rotation.x = -Math.PI / 2;
    oledScreen.position.y = 0.06;
    oledAnchor.add(oledScreen);

    // --- Group 0: Sculpted Top Shell, Trim, Smoked Viewport & LED Ring ---
    const shellMat = mkPhys({
      color: 0x302c28,
      roughness: 0.34,
      metalness: 0.48,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    }, 0, 1);
    const shellTrimMat = mkStd({ color: 0xc99c54, roughness: 0.24, metalness: 0.92 }, 0, 1);
    const glassMat = mkPhys({
      color: 0x1d1a18,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }, 0, 0.42);
    const ventMat = mkStd({ color: 0x161514, roughness: 0.85, metalness: 0.05 }, 0, 1);
    const ledMat = regMat(new THREE.MeshStandardMaterial({
      color: STATE_HEX.normal,
      emissive: STATE_HEX.normal,
      emissiveIntensity: 1.8,
      roughness: 0.18,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }), 0, 1);

    const topShell = new THREE.Mesh(createBeveledBox(2.92, 0.44, 2.12, 0.22, 0.08), shellMat);
    topShell.position.y = 0.42;
    layers.lid.add(topShell);

    const trim = new THREE.Mesh(createBeveledBox(2.95, 0.04, 2.15, 0.22, 0.012), shellTrimMat);
    trim.position.y = 0.2;
    layers.lid.add(trim);

    const glassWin = new THREE.Mesh(createBeveledBox(2.38, 0.05, 1.48, 0.14, 0.014), glassMat);
    glassWin.position.y = 0.64;
    layers.lid.add(glassWin);

    const ledRingGeo = new THREE.RingGeometry(0.4, 0.49, 64);
    ledRingGeo.rotateX(-Math.PI / 2);
    const ledRing = new THREE.Mesh(ledRingGeo, ledMat);
    ledRing.position.set(-0.78, 0.68, 0);
    layers.lid.add(ledRing);

    for (let i = 0; i < 4; i++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.038, 0.44), ventMat);
      slot.position.set(1.46, 0.36 + i * 0.062, -0.35);
      layers.lid.add(slot);
    }

    // =======================================================================
    // Live 3D-Projected Floating Component Callout Labels (#hwLabels)
    // =======================================================================
    const labelHost = document.getElementById('hwLabels');
    const LABEL_DEFS = [
      { text: 'Shell & LED', partIdx: 0, obj: ledRing, offset: new THREE.Vector3(0, 0.18, 0) },
      { text: 'OLED 0.96"', partIdx: 1, obj: oledAnchor, offset: new THREE.Vector3(0, 0.22, 0) },
      { text: 'ESP32-WROOM', partIdx: 2, obj: espShield, offset: new THREE.Vector3(0, 0.26, 0) },
      { text: 'MPU6050 IMU', partIdx: 3, obj: mpuAnchor, offset: new THREE.Vector3(0, 0.22, 0) },
      { text: 'SW-420', partIdx: 4, obj: swAnchor, offset: new THREE.Vector3(0, 0.28, 0) },
      { text: 'Piezo Buzzer', partIdx: 5, obj: buzzer, offset: new THREE.Vector3(0, 0.28, 0) },
      { text: '18650 Cell', partIdx: 5, obj: battery, offset: new THREE.Vector3(0, 0.32, 0) },
      { text: 'TP4056', partIdx: 5, obj: tpBoard, offset: new THREE.Vector3(0, 0.2, 0) },
    ];

    const labelEls = [];
    if (labelHost) {
      labelHost.innerHTML = '';
      LABEL_DEFS.forEach(function (def) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hw-label';
        btn.innerHTML = '<span class="hw-label__dot"></span><span>' + def.text + '</span>';
        btn.addEventListener('click', function () {
          window.dispatchEvent(new CustomEvent('quakesense:hw-label-click', { detail: { partIdx: def.partIdx } }));
        });
        labelHost.appendChild(btn);
        labelEls.push({ el: btn, def: def });
      });
    }

    const tmpVec = new THREE.Vector3();

    // =======================================================================
    // Camera, Scroll Framing, Isolation State & Direct Controls
    // =======================================================================
    let explodeTarget = 0;
    let explodeCurrent = 0;
    let xrayOn = false;
    let autoRotate = true;
    let isolateIdx = null; // null = show all solid, 0..5 = isolate that component
    let userDragging = false;
    let userInteractedAt = 0;
    let inHwSection = false;
    let inLabSection = false;

    let rotX = 0.52;
    let rotY = -0.58;
    let targetRotX = 0.52;
    let targetRotY = -0.58;
    let camDist = 6.9;
    let targetCamDist = 6.9;
    let offsetX = 1.1;
    let targetOffsetX = 1.1;
    let offsetY = -0.05;
    let targetOffsetY = -0.05;

    const targetLedColor = new THREE.Color(STATE_HEX.normal);
    const currentLedColor = new THREE.Color(STATE_HEX.normal);
    let lastOledDraw = 0;

    function applyTheme(theme) {
      const isDark = theme === 'dark';
      if (isDark) {
        shellMat.color.setHex(0x3a3632);
        skirtMat.color.setHex(0x332f2b);
        baseMat.color.setHex(0x272320);
        hemi.intensity = 1.1;
        keyLight.intensity = 2.4;
        terrainUniforms.uColor.value.setHex(0x88b0c4);
        terrainUniforms.uOpacity.value = 0.42;
      } else {
        shellMat.color.setHex(0x2e2a26);
        skirtMat.color.setHex(0x282421);
        baseMat.color.setHex(0x24201d);
        hemi.intensity = 1.18;
        keyLight.intensity = 2.5;
        terrainUniforms.uColor.value.setHex(0x6e5f4b);
        terrainUniforms.uOpacity.value = 0.36;
      }
    }
    applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');

    window.addEventListener('quakesense:theme', function (e) {
      applyTheme((e.detail && e.detail.theme) || 'dark');
    });

    // Update live preview status badge inside #lab
    window.addEventListener('quakesense:state', function (e) {
      const lbl = document.getElementById('labPreviewLabel');
      if (!lbl || !e.detail) return;
      const map = {
        normal: 'LIVE 3D RESPONSE · NORMAL',
        filtered: 'LIVE 3D RESPONSE · NOISE FILTERED',
        advisory: 'LIVE 3D RESPONSE · P-WAVE TREMOR',
        critical: 'LIVE 3D RESPONSE · S-WAVE SHAKING',
      };
      lbl.textContent = map[e.detail.alertState] || map.normal;
    });

    window.addEventListener('quakesense:hw-part', function (e) {
      const p = e.detail;
      if (!p) return;
      isolateIdx = (typeof p.isolateIdx === 'number') ? p.isolateIdx : null;
      if (p.rot) {
        targetRotX = p.rot.x;
        targetRotY = p.rot.y;
      }
      if (typeof p.dist === 'number') targetCamDist = p.dist;
      if (typeof p.explode === 'number') explodeTarget = p.explode;
      userInteractedAt = performance.now();
    });

    window.addEventListener('quakesense:hw-explode', function (e) {
      if (e.detail && typeof e.detail.value === 'number') {
        explodeTarget = Math.max(0, Math.min(1, e.detail.value));
      }
    });

    window.addEventListener('quakesense:hw-xray', function (e) {
      if (e.detail) xrayOn = Boolean(e.detail.on);
    });

    window.addEventListener('quakesense:hw-auto', function (e) {
      if (e.detail) autoRotate = Boolean(e.detail.on);
    });

    window.addEventListener('quakesense:hw-reset', function () {
      xrayOn = false;
      autoRotate = true;
      isolateIdx = null;
      explodeTarget = 0;
      targetRotX = 0.52;
      targetRotY = -0.58;
      targetCamDist = window.innerWidth < 900 ? 8.2 : 6.0;
      userInteractedAt = 0;
    });

    function updateFraming() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const docH = Math.max(1, document.documentElement.scrollHeight - vh);
      const sp = Math.max(0, Math.min(1, window.scrollY / docH));
      const mobile = vw < 900;
      const recentlyDragged = performance.now() - userInteractedAt < 4500;

      const hwEl = document.getElementById('hardware');
      const labSlot = document.getElementById('labPreviewSlot');
      inHwSection = false;
      inLabSection = false;

      if (labSlot) {
        const lr = labSlot.getBoundingClientRect();
        if (lr.bottom > 60 && lr.top < vh * 0.85) {
          inLabSection = true;
          // Project slot screen center directly into world coordinates so the
          // shaking 3D node sits squarely inside the open #labPreviewSlot!
          const slotCenterY = (lr.top + lr.bottom) * 0.5;
          const slotCenterX = (lr.left + lr.right) * 0.5;
          const ndcX = (slotCenterX / vw) * 2 - 1;
          const ndcY = 1 - (slotCenterY / vh) * 2;
          const labDist = mobile ? 9.6 : 7.8;
          const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * labDist;
          const halfW = halfH * camera.aspect;

          targetCamDist = labDist;
          targetOffsetX = ndcX * halfW;
          targetOffsetY = ndcY * halfH * 0.92 + 0.1;
          // Show whole solid node nicely during Live Lab shake test
          if (!recentlyDragged) {
            targetRotX = 0.56;
          }
          return;
        }
      }

      if (hwEl) {
        const r = hwEl.getBoundingClientRect();
        inHwSection = r.top < vh * 0.6 && r.bottom > vh * 0.3;
      }

      if (inHwSection) {
        targetOffsetX = mobile ? 0 : 0.35;
        targetOffsetY = mobile ? 0.25 : 0.08;
        if (!recentlyDragged) targetCamDist = mobile ? 8.2 : 6.0;
      } else if (sp < 0.22) {
        // Non-interactive page: smoothly return to normal resting showcase pose
        userInteractedAt = 0;
        targetRotX = 0.52;
        targetOffsetX = mobile ? 0 : 1.12;
        targetOffsetY = mobile ? 0.4 : -0.05;
        targetCamDist = mobile ? 8.6 : 6.8;
      } else if (sp < 0.56) {
        userInteractedAt = 0;
        targetRotX = 0.52;
        targetOffsetX = mobile ? 0 : -1.35;
        targetOffsetY = 0.14;
        targetCamDist = mobile ? 9.2 : 8.2;
      } else {
        userInteractedAt = 0;
        targetRotX = 0.52;
        targetOffsetX = 0;
        targetOffsetY = 0.3;
        targetCamDist = mobile ? 9.4 : 8.2;
      }
    }

    window.addEventListener('scroll', updateFraming, { passive: true });
    updateFraming();

    function bindOrbitDrag(el) {
      if (!el) return;
      let lastX = 0;
      let lastY = 0;

      el.addEventListener('pointerdown', function (e) {
        if (e.target.closest('.hw-part-card') || e.target.closest('button') || e.target.closest('.lab-preview-quick')) return;
        userDragging = true;
        userInteractedAt = performance.now();
        lastX = e.clientX;
        lastY = e.clientY;
        if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
      });

      el.addEventListener('pointermove', function (e) {
        if (!userDragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        targetRotY += dx * 0.009;
        targetRotX = Math.max(0.18, Math.min(1.42, targetRotX + dy * 0.007));
        userInteractedAt = performance.now();
      });

      const stopDrag = function (e) {
        userDragging = false;
        if (el.releasePointerCapture) {
          try { el.releasePointerCapture(e.pointerId); } catch (_) {}
        }
      };
      el.addEventListener('pointerup', stopDrag);
      el.addEventListener('pointercancel', stopDrag);
    }

    // User can drag-rotate ONLY inside 3D Node (#hwOrbitZone) & Live Lab (#labPreviewSlot)
    bindOrbitDrag(document.getElementById('hwOrbitZone'));
    bindOrbitDrag(document.getElementById('labPreviewSlot'));

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      updateFraming();
    });

    const clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const st = (window.QuakeState && window.QuakeState.get()) || {
        alertState: 'normal',
        peakG: 0.012,
        freqHz: 0.4,
        accelX: 0,
        accelZ: 0,
      };

      // Continuously track #labPreviewSlot while scrolling inside Live Lab
      updateFraming();

      if (autoRotate && !userDragging) {
        targetRotY += dt * (inLabSection ? 0.16 : 0.28);
      }

      rotX += (targetRotX - rotX) * 0.085;
      rotY += (targetRotY - rotY) * 0.085;
      camDist += (targetCamDist - camDist) * (inLabSection ? 0.14 : 0.065);
      offsetX += (targetOffsetX - offsetX) * (inLabSection ? 0.18 : 0.065);
      offsetY += (targetOffsetY - offsetY) * (inLabSection ? 0.18 : 0.065);

      const effExplode = inHwSection ? explodeTarget : 0.0;
      explodeCurrent += (effExplode - explodeCurrent) * 0.1;

      camera.position.set(0, inLabSection ? 0 : camDist * 0.34, camDist);
      camera.lookAt(0, 0, 0);

      // Physical shake synced clearly to tremor/quake/noise scenarios
      const shake = st.alertState === 'critical'
        ? 0.22
        : (st.alertState === 'advisory' ? 0.085 : (st.alertState === 'filtered' ? 0.032 : 0));
      const sx = (st.accelX || 0) * shake + (shake ? Math.sin(elapsed * 34) * shake * 0.32 : 0);
      const sz = (st.accelZ || 0) * shake + (shake ? Math.cos(elapsed * 29) * shake * 0.26 : 0);

      worldRoot.position.set(offsetX + sx, offsetY + Math.sin(elapsed * 0.9) * 0.035, sz);
      nodeGroup.rotation.set(rotX, rotY, 0);

      // Smooth Exploded View (OLED lifts clearly above the top shell when exploded)
      layers.base.position.y = -explodeCurrent * 0.95;
      layers.power.position.y = -explodeCurrent * 0.45;
      layers.sensors.position.y = explodeCurrent * 0.08;
      layers.pcb.position.y = explodeCurrent * 0.58;
      layers.lid.position.y = explodeCurrent * 1.18;
      layers.oled.position.y = explodeCurrent * 1.72;

      // Apply Isolation Transparency + X-Ray ONLY inside 3D Node (#hardware)
      // Everywhere else on the page the product smoothly returns to normal solid!
      const activeIso = inHwSection ? isolateIdx : null;
      const effXray = inHwSection ? xrayOn : false;
      for (let i = 0; i < matRegistry.length; i++) {
        const entry = matRegistry[i];
        let wantOp = entry.baseOpacity;
        if (activeIso !== null) {
          wantOp = entry.groupIdx === activeIso ? entry.baseOpacity : Math.min(entry.baseOpacity, 0.12);
        } else if (effXray && entry.groupIdx === 0) {
          wantOp = Math.min(entry.baseOpacity, 0.16);
        }
        entry.curOpacity += (wantOp - entry.curOpacity) * 0.12;
        entry.mat.opacity = entry.curOpacity;
        entry.mat.depthWrite = entry.curOpacity > 0.48;
      }

      // Status LED ring color + pulse
      targetLedColor.setHex(STATE_HEX[st.alertState] !== undefined ? STATE_HEX[st.alertState] : STATE_HEX.normal);
      currentLedColor.lerp(targetLedColor, 0.12);
      ledMat.color.copy(currentLedColor);
      ledMat.emissive.copy(currentLedColor);
      ledMat.emissiveIntensity = st.alertState === 'critical'
        ? 1.9 + Math.sin(elapsed * 12) * 1.25
        : (st.alertState === 'advisory' ? 1.5 + Math.sin(elapsed * 5) * 0.65 : 1.3);

      // Animate seismic radar shader beneath the node (hidden clutter in Lab slot)
      terrain.visible = !inLabSection;
      datumGroup.visible = !inLabSection;
      terrainUniforms.uTime.value = elapsed;
      const wantAmp = st.alertState === 'critical' ? 0.28 : (st.alertState === 'advisory' ? 0.13 : (st.alertState === 'filtered' ? 0.05 : 0.024));
      terrainUniforms.uAmp.value += (wantAmp - terrainUniforms.uAmp.value) * 0.08;
      terrainUniforms.uFreq.value = st.alertState === 'critical' ? 6.2 : (st.alertState === 'advisory' ? 3.5 : 1.8);
      terrainUniforms.uAccent.value.copy(currentLedColor);
      datumGroup.position.x = offsetX * 0.45;
      datumGroup.rotation.y = elapsed * 0.08;

      if (elapsed - lastOledDraw > 0.1) {
        oled.render(st, elapsed);
        lastOledDraw = elapsed;
      }

      renderer.render(scene, camera);

      // Show floating callout labels ONLY inside 3D Node (#hardware)
      const showLabels = inHwSection;
      if (labelHost) {
        labelHost.classList.toggle('is-visible', showLabels);
        if (showLabels) {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          for (let i = 0; i < labelEls.length; i++) {
            const item = labelEls[i];
            item.def.obj.getWorldPosition(tmpVec);
            tmpVec.add(item.def.offset);
            tmpVec.project(camera);
            const sx2 = (tmpVec.x * 0.5 + 0.5) * vw;
            const sy2 = (-tmpVec.y * 0.5 + 0.5) * vh;
            item.el.style.left = sx2.toFixed(1) + 'px';
            item.el.style.top = sy2.toFixed(1) + 'px';
            item.el.classList.toggle('is-active', activeIso === item.def.partIdx);
            item.el.classList.toggle('is-dim', activeIso !== null && activeIso !== item.def.partIdx);
          }
        }
      }
    }

    animate();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
