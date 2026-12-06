import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// Exploding Kittens 2 inspired 3D Warm Wooden Tabletop Stage with 3D Illustrated Oatmeal Standee Avatars
const AVATAR_URLS = [
  '/art/avatars/av1.jpg',
  '/art/avatars/av2.jpg',
  '/art/avatars/av3.jpg',
  '/art/avatars/av4.jpg',
  '/art/avatars/av5.jpg',
  '/art/avatars/av6.jpg',
  '/art/avatars/av7.jpg',
  '/art/avatars/av8.jpg',
];

function hashStr(s, seed = 0) {
  let h = seed;
  for (const ch of String(s || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

function makeWoodTexture() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 1024;
  const ctx = cv.getContext('2d');
  // Rich warm Exploding Kittens 2 amber-walnut wood planks
  ctx.fillStyle = '#8b4e24';
  ctx.fillRect(0, 0, 1024, 1024);
  const planks = 8;
  const ph = 1024 / planks;
  const tones = ['#8f5126', '#844921', '#96562a', '#7e451f', '#8c4e24', '#945328', '#824820', '#8d5025'];
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(0, i * ph, 1024, ph - 3);
    // Subtle wood grain streaks
    ctx.strokeStyle = 'rgba(42, 18, 6, 0.14)';
    ctx.lineWidth = 2;
    for (let g = 0; g < 18; g++) {
      const y = i * ph + (g + 0.5) * (ph / 18);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 1024; x += 64) {
        ctx.lineTo(x, y + Math.sin(x * 0.012 + i * 2 + g) * 3);
      }
      ctx.stroke();
    }
    // Plank seam
    ctx.fillStyle = 'rgba(26, 11, 4, 0.52)';
    ctx.fillRect(0, (i + 1) * ph - 3, 1024, 3);
  }
  // Warm center lamp glow vignette
  const grad = ctx.createRadialGradient(512, 512, 80, 512, 512, 620);
  grad.addColorStop(0, 'rgba(255, 220, 145, 0.24)');
  grad.addColorStop(0.6, 'rgba(255, 195, 110, 0.04)');
  grad.addColorStop(1, 'rgba(18, 8, 3, 0.52)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeDeckBackTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 700;
  const ctx = cv.getContext('2d');
  // Rich crimson Exploding Kittens 2 style deck back
  const grad = ctx.createRadialGradient(256, 300, 40, 256, 350, 420);
  grad.addColorStop(0, '#9e1c24');
  grad.addColorStop(1, '#5a0c12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 700);
  ctx.strokeStyle = '#ffd15c';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 464, 652);
  // Paw emblem + bold title
  ctx.fillStyle = '#ffd15c';
  ctx.font = 'bold 110px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🐾', 256, 290);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Barlow Condensed", sans-serif';
  ctx.fillText('PAWS & CLAWS', 256, 395);
  ctx.fillStyle = '#ffd15c';
  ctx.font = '900 34px "Barlow Condensed", sans-serif';
  ctx.fillText('FORM 27B/6', 256, 448);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Flood-fill remove the solid flat comic background so each avatar is a true transparent 2.5D character cutout!
function makeCutoutTexture(url, onReady) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const w = 384, h = 384;
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    const idxAt = (x, y) => (y * w + x) * 4;
    // Sample 4 corners to get background color
    const cs = [idxAt(2, 2), idxAt(w - 3, 2), idxAt(2, h - 3), idxAt(w - 3, h - 3)];
    const bg = [0, 1, 2].map(k => cs.map(p => d[p + k]).sort((a, b) => a - b)[1]);
    const dist = p => Math.hypot(d[p] - bg[0], d[p + 1] - bg[1], d[p + 2] - bg[2]);

    const vis = new Uint8Array(w * h);
    const q = new Int32Array(w * h);
    let head = 0, tail = 0;
    const tryPush = (x, y) => {
      const k = y * w + x;
      if (vis[k]) return;
      if (dist(k * 4) < 64) { vis[k] = 1; q[tail++] = k; }
    };
    for (let x = 0; x < w; x++) { tryPush(x, 0); tryPush(x, h - 1); }
    for (let y = 0; y < h; y++) { tryPush(0, y); tryPush(w - 1, y); }

    while (head < tail) {
      const k = q[head++];
      d[k * 4 + 3] = 0;
      const x = k % w, y = (k - x) / w;
      if (x > 0) tryPush(x - 1, y);
      if (x < w - 1) tryPush(x + 1, y);
      if (y > 0) tryPush(x, y - 1);
      if (y < h - 1) tryPush(x, y + 1);
    }
    // 1px soft fringe cleanup
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const k = y * w + x;
        if (d[k * 4 + 3] > 0 && dist(k * 4) < 88) {
          if (!d[(k - 1) * 4 + 3] || !d[(k + 1) * 4 + 3] || !d[(k - w) * 4 + 3] || !d[(k + w) * 4 + 3]) {
            d[k * 4 + 3] = 0;
          }
        }
      }
    }
    ctx.putImageData(id, 0, 0);
    tex.needsUpdate = true;
    if (onReady) onReady(cv.toDataURL('image/png'));
  };
  img.src = url;
  return tex;
}

const COSTUMES_3D = ['tinfoil', 'judge', 'wizard', 'diver', 'chef', 'propeller', 'viking', 'robot'];
const FUR_3D = [0xe88b3a, 0xd8b48a, 0xe8b4c4, 0x8d5524, 0x262930, 0xf2c96b, 0xc78b52, 0xf2ede4];
const SUIT_3D = [0x1b6b7a, 0x433560, 0x7a288a, 0x1c7c4a, 0xb82442, 0x2b5b84, 0xd96b27, 0x3b6e5c];

function addOutlined(parent, geo, mat, outlineScale = 1.07) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  const outMat = new THREE.MeshBasicMaterial({ color: 0x141210, side: THREE.BackSide });
  const out = new THREE.Mesh(geo, outMat);
  out.scale.setScalar(outlineScale);
  m.add(out);
  parent.add(m);
  return m;
}

class Stage3D {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x3a1f0e);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    // Exploding Kittens 2 top-down angled tabletop camera (fills entire screen with warm wood table!)
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    this.camera.position.set(0, 10.6, 8.2);
    this.camera.lookAt(0, 0, 0.35);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.labelLayer = document.createElement('div');
    this.labelLayer.className = 'stage3d-labels';
    container.appendChild(this.labelLayer);

    this.texLoader = new THREE.TextureLoader();
    this.texCache = new Map();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-9, -9);

    this.avatars = new Map(); // playerIdx -> standee object (opponents + me!)
    this.flyers = [];
    this.discardMeshes = [];
    this.hoveredIdx = null;
    this.pickCallback = null;
    this.pickAllowed = new Set();
    this.lastState = null;
    this.lastTopPileCard = null;
    this.clock = new THREE.Clock();

    this.buildTableAndProps();
    this.bindEvents();
    this.animate();
  }

  getTexture(url) {
    if (!url) return null;
    if (!this.texCache.has(url)) {
      const t = this.texLoader.load(url);
      t.colorSpace = THREE.SRGBColorSpace;
      this.texCache.set(url, t);
    }
    return this.texCache.get(url);
  }

  buildTableAndProps() {
    // Cozy warm overhead lamp lighting
    this.scene.add(new THREE.HemisphereLight(0xfff0d4, 0x3b1f0d, 1.05));

    const lamp = new THREE.SpotLight(0xffe6b3, 52, 40, Math.PI / 2.6, 0.55, 1.2);
    lamp.position.set(0, 12.5, 2.2);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.bias = -0.0006;
    this.scene.add(lamp);

    this.turnLight = new THREE.PointLight(0xffd15c, 9, 8);
    this.turnLight.position.set(0, 3.2, 0);
    this.scene.add(this.turnLight);

    // Huge Warm Wood-Plank Tabletop filling the whole viewport!
    const woodTex = makeWoodTexture();
    const tablePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 22),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72, metalness: 0.04 })
    );
    tablePlane.rotation.x = -Math.PI / 2;
    tablePlane.receiveShadow = true;
    this.scene.add(tablePlane);

    // Cozy tabletop corner props (coffee mug, rubber stamp, brass pneumatic pipe) — Exploding Kittens 2 charm!
    // 1. Ceramic Coffee Mug (top-right corner)
    const mug = new THREE.Group();
    mug.position.set(6.4, 0.45, -3.4);
    const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 0.9, 20), new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.3 }));
    mugBody.castShadow = true;
    const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.05, 18), new THREE.MeshStandardMaterial({ color: 0x2b170c, roughness: 0.2 }));
    coffee.position.y = 0.4;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 10, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.3 }));
    handle.position.set(0.42, 0, 0);
    handle.rotation.z = -Math.PI / 2;
    mug.add(mugBody, coffee, handle);
    this.scene.add(mug);

    // 2. Bureaucratic Red Rubber Stamp (top-left corner)
    const stamp = new THREE.Group();
    stamp.position.set(-6.4, 0.02, -3.0);
    stamp.rotation.y = 0.4;
    const stampBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.65), new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.6 }));
    stampBase.position.y = 0.12; stampBase.castShadow = true;
    const stampRubber = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.61), new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.8 }));
    stampRubber.position.y = 0.04;
    const stampKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.65, 14), new THREE.MeshStandardMaterial({ color: 0x5c3419, roughness: 0.45 }));
    stampKnob.position.y = 0.55; stampKnob.castShadow = true;
    stamp.add(stampBase, stampRubber, stampKnob);
    this.scene.add(stamp);

    // 3D Crimson Draw Deck (Exploding Kittens 2 style!)
    this.deckGroup = new THREE.Group();
    this.deckGroup.position.set(-1.35, 0.02, -0.35);
    this.deckGroup.rotation.y = -0.08;
    const deckSideMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.6 });
    const deckTopMat = new THREE.MeshStandardMaterial({ map: makeDeckBackTexture(), roughness: 0.42 });
    this.deckMesh = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.62, 2.24), [deckSideMat, deckSideMat, deckTopMat, deckSideMat, deckSideMat, deckSideMat]);
    this.deckMesh.position.y = 0.31;
    this.deckMesh.castShadow = true;
    this.deckMesh.receiveShadow = true;
    this.deckGroup.add(this.deckMesh);
    this.deckTrim = new THREE.Mesh(new THREE.RingGeometry(0.01, 0.02, 4), new THREE.MeshBasicMaterial({ visible: false }));
    this.deckGroup.add(this.deckTrim);
    this.scene.add(this.deckGroup);

    // 3D Play / Discard Pile (center-right of the wood table)
    this.pileGroup = new THREE.Group();
    this.pileGroup.position.set(1.35, 0.02, -0.35);
    const pileMat = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 2.4),
      new THREE.MeshBasicMaterial({ color: 0x3b1e0c, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    pileMat.rotation.x = -Math.PI / 2;
    pileMat.position.y = 0.01;
    this.pileGroup.add(pileMat);
    this.scene.add(this.pileGroup);
  }

  buildAvatarStandee(player, pos) {
    const h = hashStr(player.name, player.idx);
    const isCat = h % 2 === 0;
    const costume = COSTUMES_3D[h % COSTUMES_3D.length];
    const furMat = new THREE.MeshToonMaterial({ color: FUR_3D[h % FUR_3D.length] });
    const suitMat = new THREE.MeshToonMaterial({ color: SUIT_3D[(h >> 2) % SUIT_3D.length] });
    const darkMat = new THREE.MeshToonMaterial({ color: 0x181718 });
    const whiteMat = new THREE.MeshToonMaterial({ color: 0xffffff });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd15c, roughness: 0.25, metalness: 0.72 });
    const pinkMat = new THREE.MeshToonMaterial({ color: 0xff9eb5 });

    const group = new THREE.Group();
    group.position.copy(pos);

    // Subtle soft shadow under character
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.1, 24),
      new THREE.MeshBasicMaterial({ color: 0x241005, transparent: true, opacity: 0.34, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1.1, 0.7, 1);
    shadow.position.y = 0.02;
    group.add(shadow);

    // Glowing active / target ring on the wood table
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.08, 1.34, 36),
      new THREE.MeshBasicMaterial({ color: 0xffd15c, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    group.add(ring);

    // Bouncing 3D Target Pointer Cone above head when attackable
    const pointer = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.82, 12),
      new THREE.MeshStandardMaterial({ color: 0xff5733, emissive: 0xaa2200, roughness: 0.3 })
    );
    pointer.rotation.x = Math.PI;
    pointer.position.set(0, 3.3, 0);
    pointer.visible = false;
    group.add(pointer);

    // Golden vertical spotlight column behind the character on active turn
    const aura = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.45, 3.1, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.position.y = 1.55;
    group.add(aura);

    // ---- FULLY 3D SCULPTED CEL-SHADED VINYL-TOY CHARACTER ----
    const charGroup = new THREE.Group();
    group.add(charGroup);

    // Chunky 3D Body in suit/costume
    const body = addOutlined(charGroup, new THREE.CapsuleGeometry(0.68, 0.72, 10, 18), suitMat, 1.07);
    body.position.set(0, 0.72, 0);

    // Cute 3D Collar / Bowtie
    const tie = addOutlined(charGroup, new THREE.ConeGeometry(0.18, 0.45, 6), new THREE.MeshToonMaterial({ color: 0xd93829 }), 1.12);
    tie.rotation.x = Math.PI;
    tie.position.set(0, 0.94, 0.68);

    // Expressive 3D Head Group
    const head = new THREE.Group();
    head.position.set(0, 1.72, 0.06);
    charGroup.add(head);

    const skull = addOutlined(head, new THREE.SphereGeometry(0.72, 22, 20), furMat, 1.06);
    skull.scale.set(1.12, 0.96, 0.98);

    // Cute 3D Muzzle / Snout + Nose + Grin
    const muzzle = addOutlined(head, new THREE.SphereGeometry(0.28, 14, 12), new THREE.MeshToonMaterial({ color: 0xfdf2e0 }), 1.08);
    muzzle.scale.set(1.25, 0.82, 0.95);
    muzzle.position.set(0, -0.14, 0.6);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), isCat ? pinkMat : darkMat);
    nose.position.set(0, -0.04, 0.83);
    head.add(nose);

    // Big Googly Oatmeal 3D Eyes (independently sized slightly for comic charm!)
    const eyes = [];
    for (const [sx, sc] of [[-0.27, 1.08], [0.27, 0.95]]) {
      const eyeW = addOutlined(head, new THREE.SphereGeometry(0.22 * sc, 14, 14), whiteMat, 1.1);
      eyeW.position.set(sx, 0.14, 0.56);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), darkMat);
      pupil.position.set(sx * 0.94, 0.14, 0.76);
      head.add(pupil);
      eyes.push({ eyeW, pupil });
    }

    // 3D Ears (pointy cat ears with pink inner OR big floppy dog ears)
    if (isCat) {
      for (const sx of [-0.46, 0.46]) {
        const ear = addOutlined(head, new THREE.ConeGeometry(0.24, 0.56, 5), furMat, 1.1);
        ear.position.set(sx, 0.62, 0);
        ear.rotation.z = -sx * 0.55;
      }
    } else {
      for (const sx of [-0.7, 0.7]) {
        const ear = addOutlined(head, new THREE.CapsuleGeometry(0.19, 0.5, 6, 12), furMat, 1.1);
        ear.position.set(sx, 0.04, -0.02);
        ear.rotation.z = sx * 0.32;
      }
    }

    // Wacky 3D Costume Hats!
    let hatProp = null;
    if (costume === 'tinfoil') {
      const foil = addOutlined(head, new THREE.ConeGeometry(0.56, 1.0, 7), new THREE.MeshStandardMaterial({ color: 0xd8e2ec, metalness: 0.88, roughness: 0.22 }), 1.06);
      foil.position.set(0, 0.92, 0);
      for (const sx of [-0.27, 0.27]) {
        const lens = addOutlined(head, new THREE.CylinderGeometry(0.23, 0.23, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0x1a1d24, metalness: 0.6, roughness: 0.15 }), 1.08);
        lens.rotation.x = Math.PI / 2; lens.position.set(sx, 0.14, 0.74);
      }
    } else if (costume === 'wizard') {
      const wizMat = new THREE.MeshToonMaterial({ color: 0x6b21a8 });
      const brim = addOutlined(head, new THREE.CylinderGeometry(0.84, 0.88, 0.09, 20), wizMat, 1.06);
      brim.position.set(0, 0.58, 0);
      const cone = addOutlined(head, new THREE.ConeGeometry(0.5, 1.15, 14), wizMat, 1.06);
      cone.position.set(0.08, 1.12, 0); cone.rotation.z = -0.18;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), goldMat);
      star.position.set(0.2, 1.68, 0); head.add(star);
      hatProp = star;
    } else if (costume === 'chef') {
      const band = addOutlined(head, new THREE.CylinderGeometry(0.52, 0.54, 0.34, 16), whiteMat, 1.06);
      band.position.set(0, 0.64, 0);
      const puff = addOutlined(head, new THREE.SphereGeometry(0.58, 16, 14), whiteMat, 1.06);
      puff.position.set(0, 1.02, 0); puff.scale.set(1.16, 0.85, 1.1);
    } else if (costume === 'propeller') {
      const cap = addOutlined(head, new THREE.SphereGeometry(0.56, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshToonMaterial({ color: 0xe63946 }), 1.06);
      cap.position.set(0, 0.46, 0);
      const blades = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.16), goldMat);
      blades.position.set(0, 1.1, 0);
      head.add(blades);
      hatProp = blades;
    } else if (costume === 'viking') {
      const helm = addOutlined(head, new THREE.SphereGeometry(0.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x808a96, metalness: 0.72, roughness: 0.28 }), 1.06);
      helm.position.set(0, 0.46, 0);
      for (const sx of [-0.58, 0.58]) {
        const horn = addOutlined(head, new THREE.ConeGeometry(0.16, 0.74, 10), new THREE.MeshToonMaterial({ color: 0xf7eed4 }), 1.1);
        horn.position.set(sx, 0.84, 0);
        horn.rotation.z = -sx * 1.05;
      }
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.07, 8, 20), goldMat);
      chain.rotation.x = Math.PI / 2.4; chain.position.set(0, 1.12, 0.36);
      charGroup.add(chain);
    } else if (costume === 'robot') {
      const box = addOutlined(head, new THREE.BoxGeometry(1.22, 0.62, 1.15), new THREE.MeshToonMaterial({ color: 0xc9a06c }), 1.06);
      box.position.set(0, 0.76, 0);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 8), darkMat);
      ant.position.set(0, 1.24, 0); head.add(ant);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2200 }));
      bulb.position.set(0, 1.54, 0); head.add(bulb);
    } else if (costume === 'diver') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.86, 18, 16), new THREE.MeshStandardMaterial({ color: 0xc49524, metalness: 0.78, roughness: 0.28, transparent: true, opacity: 0.42 }));
      dome.position.set(0, 0.06, 0); head.add(dome);
      const collar = addOutlined(head, new THREE.TorusGeometry(0.65, 0.12, 10, 20), goldMat, 1.08);
      collar.rotation.x = Math.PI / 2; collar.position.set(0, -0.52, 0);
    } else {
      // Judge wig
      for (const [x, y, z] of [[-0.6, 0.28, 0], [0.6, 0.28, 0], [-0.45, 0.62, 0], [0.45, 0.62, 0], [0, 0.74, 0]]) {
        const curl = addOutlined(head, new THREE.SphereGeometry(0.32, 12, 12), whiteMat, 1.08);
        curl.position.set(x, y, z);
      }
      const mono = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 16), goldMat);
      mono.position.set(0.27, 0.14, 0.76); head.add(mono);
    }

    // Two 3D Paws reaching forward to hold the red card fan (right paw lunges to point on attack!)
    const leftPaw = addOutlined(charGroup, new THREE.SphereGeometry(0.22, 12, 12), furMat, 1.1);
    leftPaw.position.set(-0.62, 0.72, 0.88);
    const rightPaw = addOutlined(charGroup, new THREE.SphereGeometry(0.22, 12, 12), furMat, 1.1);
    rightPaw.position.set(0.62, 0.72, 0.88);

    // 3D Fanned Hand of Red Cards held in front of character
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, 0.42, 1.2);
    group.add(fanGroup);

    // Invisible click hitbox for direct 3D targeting
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.0, 12), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.5;
    hit.userData.playerIdx = player.idx;
    group.add(hit);

    // Skewed Exploding Kittens 2 Nameplate
    const labelEl = document.createElement('div');
    labelEl.className = 'ek-nameplate';
    labelEl.onclick = () => {
      if (this.pickAllowed.has(player.idx) && this.pickCallback) {
        const cb = this.pickCallback;
        this.pickAllowed = new Set();
        this.pickCallback = null;
        cb(player.idx);
      }
    };
    this.labelLayer.appendChild(labelEl);

    this.scene.add(group);
    return {
      idx: player.idx,
      isMe: false,
      group, standee: charGroup, head, eyes, hatProp, rightPaw, faceMat: furMat, aura, fanGroup, ring, pointer, hit, labelEl,
      basePos: pos.clone(),
      recoil: 0,
      lunge: 0,
      lastHandCount: -1,
    };
  }

  updateFan(av, count) {
    if (av.isMe || av.lastHandCount === count) return;
    av.lastHandCount = count;
    while (av.fanGroup.children.length) av.fanGroup.remove(av.fanGroup.children[0]);
    const n = Math.min(count, 9);
    const cardMat = new THREE.MeshStandardMaterial({ color: 0x1a1414, roughness: 0.5 });
    const backMat = new THREE.MeshStandardMaterial({ color: 0xb81d24, roughness: 0.45 });
    const cardGeo = new THREE.BoxGeometry(0.55, 0.78, 0.03);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(cardGeo, [cardMat, cardMat, cardMat, cardMat, backMat, backMat]);
      const t = n > 1 ? (i / (n - 1)) - 0.5 : 0;
      m.position.set(t * Math.min(2.1, n * 0.3), 0.1, -Math.abs(t) * 0.14);
      m.rotation.z = -t * 0.42;
      m.rotation.x = -0.35;
      m.castShadow = true;
      av.fanGroup.add(m);
    }
  }

  syncState(state) {
    this.lastState = state;
    if (!state || !state.players || !state.players.length) return;

    // Update 3D deck height
    const deckRatio = Math.max(0.14, Math.min(1, (state.deckCount || 0) / 80));
    this.deckMesh.scale.y = deckRatio;
    this.deckMesh.position.y = 0.31 * deckRatio;
    this.deckTrim.position.y = 0.62 * deckRatio + 0.01;
    this.deckTrim.material.color.setHex((state.deckCount <= 18 || state.crises >= 3) ? 0xff5733 : 0xffd15c);

    const players = state.players;
    const meIdx = state.meIdx >= 0 ? state.meIdx : 0;
    const orderedOpps = [];
    for (let k = 1; k < players.length; k++) {
      orderedOpps.push(players[(meIdx + k) % players.length]);
    }
    // Rebuild opponent cutouts if player roster changed (your own cutout sits cleanly in the bottom-left foreground!)
    if (this.avatars.size !== orderedOpps.length) {
      for (const av of this.avatars.values()) {
        this.scene.remove(av.group);
        av.labelEl.remove();
      }
      this.avatars.clear();

      orderedOpps.forEach((p, idx) => {
        const t = orderedOpps.length === 1 ? 0 : (idx / (orderedOpps.length - 1)) - 0.5;
        const x = t * Math.min(9.6, orderedOpps.length * 4.0);
        const z = -3.75 + Math.abs(t) * 1.35;
        this.avatars.set(p.idx, this.buildAvatarStandee(p, new THREE.Vector3(x, 0, z)));
      });
    }

    // Update each standee's nameplate, active halo, fan, and targeting ring
    for (const p of players) {
      const av = this.avatars.get(p.idx);
      if (!av) continue;
      av.group.scale.setScalar(p.alive ? 1 : 0.72);
      if (av.faceMat && av.faceMat.color) {
        const h = hashStr(p.name, p.idx);
        av.faceMat.color.setHex(p.alive ? FUR_3D[h % FUR_3D.length] : 0x262222);
      }
      this.updateFan(av, p.alive ? p.handCount : 0);

      const isCur = state.cur === p.idx && state.phase === 'playing';
      const canPick = this.pickAllowed.has(p.idx);
      av.pointer.visible = canPick;
      av.aura.material.opacity = isCur && p.alive ? 0.28 : 0;
      if (canPick) {
        av.ring.material.color.setHex(this.hoveredIdx === p.idx ? 0x4cd97b : 0xff5733);
        av.ring.material.opacity = 0.95;
      } else if (isCur) {
        av.ring.material.color.setHex(0xffd15c);
        av.ring.material.opacity = 0.85;
      } else {
        av.ring.material.opacity = 0;
      }

      const bizStr = p.biz && p.biz.length ? ` • 🏢 ${p.biz.join(', ')}` : '';
      av.labelEl.className = 'ek-nameplate' + (av.isMe ? ' me' : '') + (isCur ? ' active' : '') + (canPick ? ' targetable' : '') + (!p.alive ? ' dead' : '');
      av.labelEl.innerHTML = `<span class="ek-name">${p.name.toUpperCase()}${p.isBot ? ' 🤖' : ''}</span><span class="ek-meta">🃏 ${p.handCount}${p.trapCount ? ` 🪤${p.trapCount}` : ''}${p.alive && p.handCount === 1 ? ' 👑' : ''}${bizStr}</span>`;
    }

    const curAv = this.avatars.get(state.cur);
    if (curAv) {
      this.turnLight.position.set(curAv.basePos.x, 3.6, curAv.basePos.z + 0.8);
    }

    const topCard = state.tablePlays && state.tablePlays[0] && state.tablePlays[0].cards && state.tablePlays[0].cards[0];
    if (topCard && topCard !== this.lastTopPileCard) {
      this.lastTopPileCard = topCard;
      this.addCardToPile(topCard);
    }
  }

  addCardToPile(cardName) {
    let url = null;
    if (cardName !== '__TRAP__') {
      url = cardName.startsWith('CRISIS:') ? `/art/CRISIS_${cardName.split(':')[1]}.jpg` : `/art/${cardName}.jpg`;
    }
    const tex = url ? this.getTexture(url) : null;
    const faceMat = tex
      ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 })
      : new THREE.MeshStandardMaterial({ color: 0xb82442, roughness: 0.5 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.035, 2.08), [edgeMat, edgeMat, faceMat, edgeMat, edgeMat, edgeMat]);
    mesh.position.set((Math.random() - 0.5) * 0.22, 0.03 + this.discardMeshes.length * 0.036, (Math.random() - 0.5) * 0.22);
    mesh.rotation.y = (Math.random() - 0.5) * 0.36;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.pileGroup.add(mesh);
    this.discardMeshes.push(mesh);
    if (this.discardMeshes.length > 8) {
      const old = this.discardMeshes.shift();
      this.pileGroup.remove(old);
      this.discardMeshes.forEach((m, i) => { m.position.y = 0.03 + i * 0.036; });
    }
  }

  seatPos3D(pIdx) {
    const av = this.avatars.get(pIdx);
    if (av && !av.isMe) return new THREE.Vector3(av.basePos.x, 1.0, av.basePos.z + 1.1);
    return new THREE.Vector3(0, 0.9, 4.6);
  }

  spawnFly3D(fromPos, toPos, cardName, duration = 0.64) {
    let url = null;
    if (cardName && cardName !== '__TRAP__') {
      url = cardName.startsWith('CRISIS:') ? `/art/CRISIS_${cardName.split(':')[1]}.jpg` : `/art/${cardName}.jpg`;
    }
    const tex = url ? this.getTexture(url) : null;
    const topMat = tex
      ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38 })
      : new THREE.MeshStandardMaterial({ color: cardName === '__TRAP__' ? 0xb82442 : 0x1d242c, roughness: 0.5 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.04, 2.0), topMat);
    mesh.castShadow = true;
    mesh.position.copy(fromPos);
    this.scene.add(mesh);
    this.flyers.push({ mesh, from: fromPos.clone(), to: toPos.clone(), t: 0, dur: duration, spin: (Math.random() - 0.5) * 2.8 });
  }

  showSpeech(pIdx, text) {
    const av = this.avatars.get(pIdx);
    if (!av || !text) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const proj = new THREE.Vector3(av.basePos.x, 2.8, av.basePos.z);
    proj.project(this.camera);
    const el = document.createElement('div');
    el.className = 'stage3d-speech';
    el.textContent = text;
    el.style.left = `${(proj.x * 0.5 + 0.5) * w}px`;
    el.style.top = `${(-proj.y * 0.5 + 0.5) * h}px`;
    this.labelLayer.appendChild(el);
    setTimeout(() => el.remove(), 1650);
  }

  triggerEvent(ev) {
    const deckPos = new THREE.Vector3(-1.35, 0.72, -0.35);
    const pilePos = new THREE.Vector3(1.35, 0.55, -0.35);
    if (ev.type === 'draw') {
      this.spawnFly3D(deckPos, this.seatPos3D(ev.playerIdx), null, 0.58);
    } else if (ev.type === 'crisis') {
      const cn = ev.cards && ev.cards[0];
      this.spawnFly3D(deckPos, pilePos, cn, 0.68);
      this.showSpeech(ev.playerIdx, ev.reinsert ? 'DEFUSED!' : 'BOOM!!');
      if (ev.reinsert) {
        setTimeout(() => this.spawnFly3D(pilePos, deckPos, cn, 0.62), 680);
      }
    } else if (ev.type === 'play') {
      const from = this.seatPos3D(ev.playerIdx);
      const cn = ev.cards && ev.cards[0];
      this.spawnFly3D(from, pilePos, cn, 0.66);
      this.showSpeech(ev.playerIdx, ev.label || cn || 'PLAY!');
      const atkAv = this.avatars.get(ev.playerIdx);
      if (atkAv) atkAv.lunge = 0.65;
      if (ev.targetIdx !== null && ev.targetIdx !== undefined) {
        const vicAv = this.avatars.get(ev.targetIdx);
        if (vicAv) vicAv.recoil = 0.75;
      }
    }
  }

  setPickTargets(allowedSet, onPick) {
    this.pickAllowed = allowedSet || new Set();
    this.pickCallback = onPick || null;
    if (this.lastState) this.syncState(this.lastState);
  }

  bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', e => {
      const r = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      if (this.pickAllowed.size > 0) {
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hits = this.raycaster.intersectObjects([...this.avatars.values()].map(a => a.hit));
        const idx = hits.length ? hits[0].object.userData.playerIdx : null;
        this.hoveredIdx = this.pickAllowed.has(idx) ? idx : null;
        dom.style.cursor = this.hoveredIdx !== null ? 'pointer' : 'default';
      } else {
        this.hoveredIdx = null;
        dom.style.cursor = 'default';
      }
    });
    dom.addEventListener('click', () => {
      if (this.hoveredIdx !== null && this.pickCallback) {
        const cb = this.pickCallback;
        const chosen = this.hoveredIdx;
        this.pickAllowed = new Set();
        this.pickCallback = null;
        this.hoveredIdx = null;
        cb(chosen);
      }
    });
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    for (const av of this.avatars.values()) {
      const isCur = this.lastState && this.lastState.cur === av.idx;
      const bob = Math.sin(t * (isCur ? 5.5 : 2.2) + av.idx * 1.7) * (isCur ? 0.16 : 0.05);
      av.group.position.y = Math.max(0, bob);
      if (av.head) {
        av.head.rotation.y = Math.sin(t * 1.3 + av.idx) * 0.24;
        av.head.rotation.z = Math.sin(t * 1.9 + av.idx) * 0.07;
      }
      if (av.hatProp) av.hatProp.rotation.y += dt * 8.5;
      if (av.rightPaw) {
        av.rightPaw.position.z = av.lunge > 0 ? 0.88 + Math.sin(av.lunge * Math.PI / 0.65) * 0.95 : 0.88;
      }

      if (av.lunge > 0) {
        av.lunge = Math.max(0, av.lunge - dt);
        av.group.position.z = av.basePos.z + Math.sin(av.lunge * Math.PI / 0.65) * 0.55;
      } else {
        av.group.position.z = av.basePos.z;
      }

      if (av.recoil > 0) {
        av.recoil = Math.max(0, av.recoil - dt);
        av.group.position.x = av.basePos.x + Math.sin(av.recoil * 38) * 0.28;
      } else {
        av.group.position.x = av.basePos.x;
      }

      if (av.pointer.visible) {
        av.pointer.position.y = 3.25 + Math.sin(t * 7.5) * 0.24;
        av.pointer.rotation.y += dt * 3;
      }

      // Project nameplate right above the character's head, clamped inside viewport so middle player never clips!
      const proj = new THREE.Vector3(av.group.position.x, 3.0, av.group.position.z);
      proj.project(this.camera);
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = Math.max(46, (-proj.y * 0.5 + 0.5) * h);
      av.labelEl.style.left = `${sx}px`;
      av.labelEl.style.top = `${sy}px`;
    }

    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      f.t += dt / f.dur;
      if (f.t >= 1) {
        this.scene.remove(f.mesh);
        this.flyers.splice(i, 1);
      } else {
        const u = 1 - Math.pow(1 - f.t, 3);
        f.mesh.position.lerpVectors(f.from, f.to, u);
        f.mesh.position.y += Math.sin(u * Math.PI) * 2.4;
        f.mesh.rotation.y = f.spin * u;
        f.mesh.rotation.x = Math.sin(u * Math.PI) * 0.45;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.makeAvatarCutout = makeCutoutTexture;
window.initStage3D = function (container) {
  try {
    return new Stage3D(container);
  } catch (e) {
    console.warn('3D Stage unavailable:', e);
    return null;
  }
};
