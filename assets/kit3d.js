"use strict";
// Shared 3D kit for every scene on the site: modern three.js, real orbit
// controls, image-based lighting, and solid "printed" blocks with labels on
// every face so each model reads from any angle.
// A classic script (works from file:// too). Each page imports three.js as an
// ES module from the CDN and hands it in: const K3 = makeK3({ THREE, ... }).
window.makeK3 = function ({ THREE, OrbitControls, RoundedBoxGeometry, RoomEnvironment }) {
  // The banner's dusk palette.
  const DUSK = {
    ink: '#231B3B', night: '#241C3D', violet: '#3B2E5A', plum: '#4B3B7C', iris: '#6A5596', mauve: '#8C6D9C',
    lavender: '#A99FD6', lilac: '#C9C0EC', rosewood: '#C08FA0', peach: '#EBA77E', apricot: '#F2B48A',
    blush: '#F4B3A2', coral: '#E07A5F', ember: '#B9462F', gold: '#F2B24C', butter: '#F6D58A',
    sand: '#EFD0AE', cream: '#F6EAD9', card: '#FDF8F2', sky: '#9CC9D9'
  };

  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function makeRenderer(canvas, { exposure = 1, shadows = true } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    if (!renderer.getContext()) throw new Error('no WebGL context');
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = exposure;
    if (shadows) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    return renderer;
  }

  // Soft studio reflections plus a warm dusk key and a lavender rim.
  function duskLights(renderer, scene, { target = new THREE.Vector3(), span = 10, key = [9, 18, 12], envIntensity = 0.55 } = {}) {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = envIntensity;
    pm.dispose();
    scene.add(new THREE.HemisphereLight('#FFE3C8', '#4B3B72', 1.1));
    const sun = new THREE.DirectionalLight('#FFD6B0', 2.6);
    sun.position.set(target.x + key[0], target.y + key[1], target.z + key[2]);
    sun.target.position.copy(target);
    scene.add(sun.target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 90 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    scene.add(sun);
    const rim = new THREE.DirectionalLight('#B9AEF0', 1.6);
    rim.position.set(target.x - key[0] * 1.2, target.y + key[1] * 0.4, target.z - key[2] * 1.4);
    scene.add(rim);
    return { sun, rim };
  }

  // Full 360° orbit. The page keeps scrolling: zoom needs Ctrl/⌘ + wheel (or a
  // trackpad pinch), and on touch a vertical swipe still scrolls the page.
  function makeOrbit(camera, dom, { target, minDistance = 4, maxDistance = 80, autoRotateSpeed = 0.7, idle = 4 } = {}) {
    const controls = new OrbitControls(camera, dom);
    if (target) controls.target.copy(target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.8;
    controls.zoomSpeed = 0.9;
    controls.minDistance = minDistance;
    controls.maxDistance = maxDistance;
    controls.minPolarAngle = 0.02;
    controls.maxPolarAngle = Math.PI - 0.02;
    controls.autoRotateSpeed = autoRotateSpeed;
    controls.autoRotate = !REDUCED;
    dom.style.touchAction = 'pan-y';
    dom.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); }, { capture: true });
    const state = { last: -1e9, hold: false };
    controls.addEventListener('start', () => { state.last = performance.now(); controls.autoRotate = false; });
    controls.addEventListener('end', () => { state.last = performance.now(); });
    controls.tickIdle = () => {
      if (REDUCED || state.hold) { controls.autoRotate = false; return; }
      if (!controls.autoRotate && performance.now() - state.last > idle * 1000) controls.autoRotate = true;
    };
    controls.holdIdle = (on) => { state.hold = on; if (on) controls.autoRotate = false; else state.last = performance.now(); };
    return controls;
  }

  function canvasTexture(c) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // A printed label: background colour, a fine inset frame, a serif title and an
  // optional mono subtitle. Drawn at 2048px wide so it stays sharp up close.
  function labelTexture(title, sub, bg, fg, w, h, { frame = true, align = 'center' } = {}) {
    const cw = 2048, ch = Math.max(96, Math.round(cw * h / w));
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
    if (frame) {
      const inset = Math.min(30, ch * 0.08);
      g.strokeStyle = fg; g.globalAlpha = 0.7; g.lineWidth = Math.max(5, ch * 0.022);
      g.strokeRect(inset, inset, cw - 2 * inset, ch - 2 * inset);
      g.globalAlpha = 1;
    }
    g.fillStyle = fg; g.textAlign = align; g.textBaseline = 'middle';
    const x = align === 'center' ? cw / 2 : cw * 0.07;
    let size = Math.round(sub ? ch * 0.4 : ch * 0.5);
    const font = () => { g.font = `700 ${size}px "Fraunces", Georgia, serif`; };
    font();
    while (g.measureText(title).width > cw * 0.84 && size > 12) { size -= 4; font(); }
    g.fillText(title, x, sub ? ch * 0.42 : ch * 0.54);
    if (sub) {
      let s2 = Math.round(Math.min(ch * 0.17, 74));
      g.font = `600 ${s2}px "IBM Plex Mono", monospace`;
      while (g.measureText(sub).width > cw * 0.86 && s2 > 10) { s2 -= 2; g.font = `600 ${s2}px "IBM Plex Mono", monospace`; }
      g.globalAlpha = 0.95;
      g.fillText(sub, x, ch * 0.77);
      g.globalAlpha = 1;
    }
    return canvasTexture(c);
  }

  function mat(color, extra) {
    return new THREE.MeshPhysicalMaterial(Object.assign({ color, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.45, sheen: 0.3, sheenColor: new THREE.Color('#FFE6D2') }, extra || {}));
  }

  // Thin ink shell behind a mesh: the printed outline, but as real geometry.
  function inkShell(geo, ink = DUSK.ink, scale = 1.035) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: ink, side: THREE.BackSide }));
    m.scale.setScalar(scale);
    m.userData.shell = true;
    m.raycast = () => {};
    return m;
  }

  // A solid rounded block with its label printed on all four sides.
  function block({ w, h, d, color, fg = DUSK.ink, title, sub, radius = 0.12, outline = true }) {
    const group = new THREE.Group();
    const geo = new RoundedBoxGeometry(w, h, d, 4, Math.min(radius, h / 2.2, d / 2.2));
    const body = new THREE.Mesh(geo, mat(color));
    body.castShadow = true; body.receiveShadow = true;
    group.add(body);
    if (outline) {
      const shell = inkShell(new RoundedBoxGeometry(w + 0.07, h + 0.07, d + 0.07, 3, Math.min(radius, h / 2.2, d / 2.2) + 0.035), fg === DUSK.card ? DUSK.ink : DUSK.ink, 1);
      group.add(shell);
    }
    if (title) {
      const r = Math.min(radius, h / 2.2, d / 2.2);
      const fw = w - 2 * r, fh = h - 2 * r * 0.6, sw = d - 2 * r;
      const faceTex = labelTexture(title, sub, color, fg, fw, fh);
      const sideTex = labelTexture(title, null, color, fg, sw, fh, { frame: false });
      const faceMat = mat('#FFFFFF', { map: faceTex, roughness: 0.55, clearcoat: 0.2 });
      const sideMat = mat('#FFFFFF', { map: sideTex, roughness: 0.55, clearcoat: 0.2 });
      const add = (m, pw, ph, x, z, ry) => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), m);
        p.position.set(x, 0, z); p.rotation.y = ry; p.receiveShadow = true;
        group.add(p);
      };
      add(faceMat, fw, fh, 0, d / 2 + 0.003, 0);
      add(faceMat, fw, fh, 0, -d / 2 - 0.003, Math.PI);
      if (sw > 0.6) {
        add(sideMat, sw, fh, w / 2 + 0.003, 0, Math.PI / 2);
        add(sideMat, sw, fh, -w / 2 - 0.003, 0, -Math.PI / 2);
      }
    }
    group.userData.body = body;
    return group;
  }

  // Ink tube along points, with an optional cone head.
  function tube(points, { radius = 0.06, head = true, color = DUSK.ink } = {}) {
    const group = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const m = mat(color, { roughness: 0.4, clearcoat: 0.4 });
    const t = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(16, points.length * 20), radius, 12, false), m);
    t.castShadow = true;
    group.add(t);
    if (head) {
      const end = points[points.length - 1], prev = curve.getPointAt(0.96);
      const dir = new THREE.Vector3().subVectors(end, prev).normalize();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius * 2.6, radius * 5.2, 20), m);
      cone.position.copy(end).addScaledVector(dir, -radius * 2.2);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      cone.castShadow = true;
      group.add(cone);
    }
    group.userData.curve = curve;
    return group;
  }

  // A low-poly floating island, the banner's ground, to stand a model on.
  function island({ radius = 5, top = DUSK.lilac, rock = DUSK.plum, depth = 3.4, seed = 3 } = {}) {
    const g = new THREE.Group();
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const capGeo = new THREE.CylinderGeometry(radius, radius * 0.96, 0.5, 14, 1);
    const cap = new THREE.Mesh(capGeo, mat(top, { roughness: 0.75, clearcoat: 0.05, flatShading: true }));
    cap.position.y = -0.25; cap.receiveShadow = true; cap.castShadow = true;
    g.add(cap);
    const rimGeo = new THREE.TorusGeometry(radius * 0.98, 0.06, 6, 56);
    const rim = new THREE.Mesh(rimGeo, mat(DUSK.ink, { roughness: 0.6 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.0;
    g.add(rim);
    const coneGeo = new THREE.ConeGeometry(radius * 0.96, depth, 14, 4);
    const pos = coneGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < depth / 2 - 0.01 && y > -depth / 2 + 0.01) {
        const k = 1 + (rnd() - 0.5) * 0.22;
        pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k);
      }
    }
    coneGeo.computeVertexNormals();
    const cone = new THREE.Mesh(coneGeo, mat(rock, { roughness: 0.85, clearcoat: 0, flatShading: true }));
    cone.rotation.x = Math.PI; cone.position.y = -0.5 - depth / 2;
    cone.castShadow = true;
    g.add(cone);
    return g;
  }

  // Pause rendering while a scene is off screen.
  function watchVisible(el, cb) {
    new IntersectionObserver((ents) => cb(ents[0].isIntersecting), { threshold: 0.02 }).observe(el);
  }

  const FONTS_READY = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1500))]).catch(() => {});

  return { THREE, OrbitControls, RoundedBoxGeometry, DUSK, REDUCED, makeRenderer, duskLights, makeOrbit, canvasTexture, labelTexture, mat, inkShell, block, tube, island, watchVisible, FONTS_READY };
};
