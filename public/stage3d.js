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

function makeMiniCardBackTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 180;
  const ctx = cv.getContext('2d');
  // Thick black Oatmeal comic outline around every card so cards NEVER blob together!
  ctx.fillStyle = '#14110f';
  ctx.fillRect(0, 0, 128, 180);
  const grad = ctx.createLinearGradient(0, 0, 128, 180);
  grad.addColorStop(0, '#cf232c');
  grad.addColorStop(1, '#8c141b');
  ctx.fillStyle = grad;
  ctx.fillRect(7, 7, 114, 166);
  ctx.strokeStyle = 'rgba(255, 224, 130, 0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, 96, 148);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCountBadgeTexture(count, alive = true) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  // Exploding Kittens 2 bright yellow-orange circular card-count badge with thick black ink ring!
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#14110f';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(64, 64, 44, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(0, 18, 0, 110);
  if (!alive) { g.addColorStop(0, '#3a3532'); g.addColorStop(1, '#1a1614'); }
  else if (count <= 2) { g.addColorStop(0, '#ff6b4a'); g.addColorStop(1, '#d92626'); }
  else { g.addColorStop(0, '#ffe44d'); g.addColorStop(1, '#f59e0b'); }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = (!alive || count <= 2) ? '#ffffff' : '#14110f';
  ctx.font = '900 66px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(alive ? String(count) : '💀', 64, 68);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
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

function makeDropZoneTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 700;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 512, 700);
  // Crisp Exploding Kittens 2 white dashed-outline "PLACE CARD HERE" drop zone!
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.88)';
  ctx.lineWidth = 10;
  ctx.setLineDash([28, 18]);
  ctx.lineJoin = 'round';
  const r = 34, x = 22, y = 22, w = 468, h = 656;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 240, 200, 0.07)';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 250, 238, 0.92)';
  ctx.font = '900 44px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PLACE CARD HERE', 256, 350);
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
    const maxDim = 420;
    const iw = img.naturalWidth || 384, ih = img.naturalHeight || 384;
    const w = iw >= ih ? maxDim : Math.max(64, Math.round(maxDim * iw / ih));
    const h = ih >= iw ? maxDim : Math.max(64, Math.round(maxDim * ih / iw));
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
    // Auto-trim empty side/top margins when generating 2D overlay cutouts (paws & meCorner) so they render BIG and tight!
    if (onReady) {
      let minX = w, maxX = 0, minY = h, maxY = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (d[(y * w + x) * 4 + 3] > 20) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX > minX && maxY > minY) {
        const pad = 4;
        const sx = Math.max(0, minX - pad);
        const sy = Math.max(0, minY - pad);
        const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
        const sh = Math.min(h - sy, maxY - minY + 1 + pad);
        const trimCv = document.createElement('canvas');
        trimCv.width = sw; trimCv.height = sh;
        trimCv.getContext('2d').drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh);
        tex.needsUpdate = true;
        onReady(trimCv.toDataURL('image/png'));
        return;
      }
      tex.needsUpdate = true;
      onReady(cv.toDataURL('image/png'));
      return;
    }
    tex.needsUpdate = true;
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
    // 1. Purple Ceramic Coffee Mug (top-right corner — Exploding Kittens 2 trailer prop!)
    const mug = new THREE.Group();
    mug.position.set(6.5, 0.48, -3.0);
    const mugMat = new THREE.MeshStandardMaterial({ color: 0x6254a8, roughness: 0.32 });
    const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.44, 0.96, 20), mugMat);
    mugBody.castShadow = true;
    const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.05, 18), new THREE.MeshStandardMaterial({ color: 0x2b170c, roughness: 0.2 }));
    coffee.position.y = 0.43;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.075, 10, 16, Math.PI), mugMat);
    handle.position.set(0.44, 0, 0);
    handle.rotation.z = -Math.PI / 2;
    mug.add(mugBody, coffee, handle);
    this.scene.add(mug);

    // 1b. Bowl of Golden Tortilla Chips (right edge — Exploding Kittens 2 trailer prop!)
    const bowl = new THREE.Group();
    bowl.position.set(6.9, 0.02, -0.7);
    const bowlMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 0.72, 0.68, 22),
      new THREE.MeshStandardMaterial({ color: 0x524594, roughness: 0.35 })
    );
    bowlMesh.position.y = 0.34;
    bowlMesh.castShadow = true;
    bowl.add(bowlMesh);
    const chipMat = new THREE.MeshStandardMaterial({ color: 0xf4b63c, roughness: 0.55, side: THREE.DoubleSide });
    const chipGeo = new THREE.ConeGeometry(0.32, 0.06, 3);
    for (let c = 0; c < 11; c++) {
      const chip = new THREE.Mesh(chipGeo, chipMat);
      const a = (c / 11) * Math.PI * 2;
      const r = 0.2 + (c % 3) * 0.22;
      chip.position.set(Math.cos(a) * r, 0.62 + (c % 2) * 0.1, Math.sin(a) * r);
      chip.rotation.set(0.35 + (c % 3) * 0.22, a, (c % 2 ? 0.3 : -0.25));
      chip.castShadow = true;
      bowl.add(chip);
    }
    this.scene.add(bowl);

    // 1c. Cozy Living-Room TV Remote + 2 White Dice (top-right edge — EK2 online match props!)
    const remote = new THREE.Group();
    remote.position.set(5.4, 0.08, -4.5);
    remote.rotation.y = -0.35;
    const remBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.16, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x3b3d64, roughness: 0.45 })
    );
    remBody.castShadow = true;
    remote.add(remBody);
    const btnMat = new THREE.MeshStandardMaterial({ color: 0x7b7fa8, roughness: 0.4 });
    for (let bx = -0.58; bx <= 0.58; bx += 0.24) {
      for (let bz = -0.14; bz <= 0.14; bz += 0.14) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.09), btnMat);
        b.position.set(bx, 0.1, bz);
        remote.add(b);
      }
    }
    this.scene.add(remote);

    const dieMat = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.35 });
    const d1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), dieMat);
    d1.position.set(5.1, 0.18, -3.55); d1.rotation.y = 0.4; d1.castShadow = true;
    const d2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), dieMat);
    d2.position.set(5.55, 0.18, -3.85); d2.rotation.y = -0.25; d2.castShadow = true;
    this.scene.add(d1, d2);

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

    // 3D Play / Discard Pile (center-right of the wood table — EK2 dashed "PLACE CARD HERE" drop zone!)
    this.pileGroup = new THREE.Group();
    this.pileGroup.position.set(1.35, 0.02, -0.35);
    this.pileGroup.rotation.y = 0.08;
    const pileMat = new THREE.Mesh(
      new THREE.PlaneGeometry(1.86, 2.52),
      new THREE.MeshBasicMaterial({ map: makeDropZoneTexture(), transparent: true, opacity: 0.92, side: THREE.DoubleSide })
    );
    pileMat.rotation.x = -Math.PI / 2;
    pileMat.position.y = 0.015;
    this.pileGroup.add(pileMat);
    this.scene.add(this.pileGroup);

    // 3D Row of YOUR Owned Ministry Industries laid face-up on the wood table in front of you!
    this.myBizGroup = new THREE.Group();
    this.myBizGroup.position.set(0, 0.04, 1.58);
    this.myBizKey = '';
    this.scene.add(this.myBizGroup);
  }

  buildAvatarStandee(player, pos) {
    const h = hashStr(player.name, player.idx);
    const avUrl = AVATAR_URLS[h % AVATAR_URLS.length];
    const tex = makeCutoutTexture(avUrl);

    const group = new THREE.Group();
    group.position.copy(pos);

    // Glowing active / target ring on the wood table (only visible on active turn or target pick!)
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.42, 36),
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
    pointer.position.set(0, 3.35, 0);
    pointer.visible = false;
    group.add(pointer);

    // Golden vertical spotlight column behind the character on active turn (like DOOLEYNOTED!)
    const aura = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.48, 3.2, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.position.y = 1.6;
    group.add(aura);

    // 3D-Extruded Cel-Shaded Figurine (multi-layer silhouette thickness so it has real 3D volume when turning/bobbing!)
    const standeeSize = 3.1;
    const standee = new THREE.Group();
    standee.position.set(0, standeeSize * 0.47, 0);
    standee.rotation.x = -0.54;
    const planeGeo = new THREE.PlaneGeometry(standeeSize, standeeSize);
    const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide });
    const depthMat = new THREE.MeshBasicMaterial({ map: tex, color: 0x1a1512, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide });
    // 4 extruded dark-ink depth slices behind the front 3D figurine face
    for (let s = 4; s >= 1; s--) {
      const slice = new THREE.Mesh(planeGeo, depthMat);
      slice.position.z = -s * 0.045;
      standee.add(slice);
    }
    const front = new THREE.Mesh(planeGeo, faceMat);
    front.position.z = 0;
    standee.add(front);
    group.add(standee);

    // 3D Fanned Hand of Red Cards held right in front of the character (just like Exploding Kittens 2!)
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, 0.38, 1.05);
    group.add(fanGroup);

    // 3D Owned Ministry Industry Cards laid face-up on the wood table in front of each opponent!
    const bizGroup = new THREE.Group();
    bizGroup.position.set(0, 0.03, 1.88);
    group.add(bizGroup);

    // Invisible click hitbox for direct 3D targeting
    const hit = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.9, 1.5), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.4;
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
      group, standee, faceMat, aura, fanGroup, bizGroup, ring, pointer, hit, labelEl,
      basePos: pos.clone(),
      recoil: 0,
      lunge: 0,
      lastHandCount: -1,
      lastBizKey: '',
    };
  }

  updateFan(av, count, alive = true) {
    if (av.isMe || (av.lastHandCount === count && av.lastAlive === alive)) return;
    if (av.lastHandCount >= 0) av.fanPop = 0.45;
    av.lastHandCount = count;
    av.lastAlive = alive;
    while (av.fanGroup.children.length) av.fanGroup.remove(av.fanGroup.children[0]);
    if (!this.miniCardBackTex) this.miniCardBackTex = makeMiniCardBackTexture();
    const n = Math.min(count, 9);
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x14110f, roughness: 0.55 });
    const faceMat = new THREE.MeshBasicMaterial({ map: this.miniCardBackTex });
    const cardGeo = new THREE.BoxGeometry(0.56, 0.8, 0.032);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(cardGeo, [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, faceMat]);
      const t = n > 1 ? (i / (n - 1)) - 0.5 : 0;
      // Distinct z-layering & crisp dark outlines so every card is clearly separated!
      m.position.set(t * Math.min(2.2, n * 0.34), 0.12 - Math.abs(t) * 0.06, i * 0.025);
      m.rotation.z = -t * 0.44;
      m.rotation.x = -0.35;
      m.castShadow = true;
      av.fanGroup.add(m);
    }
    // Big, unmistakable Exploding Kittens 2 circular card-count badge right on the front-right of the fan!
    const badgeMat = new THREE.SpriteMaterial({ map: makeCountBadgeTexture(count, alive), transparent: true, depthTest: false });
    const badge = new THREE.Sprite(badgeMat);
    badge.scale.set(0.76, 0.76, 1);
    badge.position.set(Math.min(1.15, Math.max(0.55, n * 0.16 + 0.32)), 0.12, 0.42);
    badge.renderOrder = 20;
    av.fanGroup.add(badge);
  }

  renderBizRow3D(container, bizList, isMe = false) {
    while (container.children.length) container.remove(container.children[0]);
    if (!bizList || !bizList.length) return;
    const BIZ_COLOR = {
      ShieldCo:  0x1b6b7a, // Peace (blue)
      MediaCo:   0xd99b00, // Education (gold)
      Lobbyists: 0xc92a42, // Love (crimson)
      Franchise: 0x1c9c5a, // Wealth (emerald)
      Holding:   0x1c9c5a,
      Hedge:     0x1b6b7a,
      Vault:     0x1c9c5a,
    };
    const w = isMe ? 1.12 : 0.78;
    const h = isMe ? 1.5 : 1.06;
    const gap = isMe ? 1.28 : 0.88;
    const cardGeo = new THREE.BoxGeometry(w, 0.04, h);
    const rimGeo = new THREE.BoxGeometry(w + 0.1, 0.025, h + 0.1);
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.45 });
    bizList.forEach((bName, idx) => {
      const col = BIZ_COLOR[bName] || 0xffd15c;
      const tex = this.getTexture(`/art/${bName}.jpg`);
      const topMat = tex
        ? new THREE.MeshBasicMaterial({ map: tex })
        : new THREE.MeshBasicMaterial({ color: col });
      const rimMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.28, roughness: 0.4 });
      const slot = new THREE.Group();
      const x = (idx - (bizList.length - 1) / 2) * gap;
      slot.position.set(x, 0.02, 0);
      slot.rotation.y = (idx - (bizList.length - 1) / 2) * -0.05;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = 0.01;
      rim.castShadow = true;
      const card = new THREE.Mesh(cardGeo, [edgeMat, edgeMat, topMat, edgeMat, edgeMat, edgeMat]);
      card.position.y = 0.032;
      card.castShadow = true;
      card.receiveShadow = true;
      slot.add(rim, card);
      container.add(slot);
    });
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
        av.faceMat.color.setHex(p.alive ? 0xffffff : 0x262222);
      }
      this.updateFan(av, p.alive ? p.handCount : 0, p.alive);
      const bKey = (p.biz || []).join('|');
      if (av.lastBizKey !== bKey) {
        av.lastBizKey = bKey;
        this.renderBizRow3D(av.bizGroup, p.alive ? p.biz : [], false);
      }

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

      const cnt = c => (p.biz || []).filter(b => b === c).length;
      const pip = (card, dot) => cnt(card) >= 2 ? dot + '²' : (cnt(card) === 1 ? dot : '⚪');
      const shIcon = cnt('ShieldCo') >= 2 ? (p.shieldUsed ? '💥' : '🛡') : '';
      const lbIcon = cnt('Lobbyists') >= 2 ? (p.lobbyUsed ? '🔓' : '🔒') : '';
      const minPips = state.cfg && state.cfg.ministry_win
        ? ` <span class="ek-min-pips" title="Ministries: Peace, Education, Love, Wealth. ² = a PAIR of that Industry, which defends (🛡 ShieldCo / 🔒 Lobbyists ready). One copy counts toward winning but does not defend.">${pip('ShieldCo', '🔵')}${pip('MediaCo', '🟡')}${pip('Lobbyists', '🔴')}${pip('Franchise', '🟢')}${shIcon}${lbIcon}</span>`
        : '';
      const bizStr = !minPips && p.biz && p.biz.length ? ` • 🏢 ${p.biz.join(', ')}` : '';
      av.labelEl.className = 'ek-nameplate' + (av.isMe ? ' me' : '') + (isCur ? ' active' : '') + (canPick ? ' targetable' : '') + (!p.alive ? ' dead' : '');
      const countBadge = `<span class="ek-count-pill${!p.alive ? ' dead' : ''}">${p.alive ? p.handCount : '💀'}</span>`;
      av.labelEl.innerHTML = `<span class="ek-name">${p.name.toUpperCase()}${p.isBot ? ' 🤖' : ''}</span><span class="ek-meta">${countBadge}${minPips}${p.trapCount ? ` 🪤${p.trapCount}` : ''}${p.alive && p.handCount === 1 ? ' 👑' : ''}${bizStr}</span>`;
    }

    const curAv = this.avatars.get(state.cur);
    if (curAv) {
      this.turnLight.position.set(curAv.basePos.x, 3.6, curAv.basePos.z + 0.8);
    }

    // Update YOUR own 3D face-up Ministry Industry row on the wooden table!
    const meP = players[meIdx];
    const myKey = meP && meP.alive ? (meP.biz || []).join('|') : '';
    if (this.myBizGroup && this.myBizKey !== myKey) {
      this.myBizKey = myKey;
      this.renderBizRow3D(this.myBizGroup, meP && meP.alive ? meP.biz : [], true);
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

  // Screen-pixel positions of the piles and seats, so 2D overlays (the reaching hands) can land on them.
  screenOf(v) {
    const c = this.container.getBoundingClientRect();
    const p = v.clone().project(this.camera);
    return { x: c.left + (p.x * 0.5 + 0.5) * c.width, y: c.top + (-p.y * 0.5 + 0.5) * c.height };
  }
  tablePoints() {
    return { deck: this.screenOf(new THREE.Vector3(-1.35, 0.72, -0.35)), pile: this.screenOf(new THREE.Vector3(1.35, 0.55, -0.35)) };
  }
  seatScreen(pIdx) { return this.screenOf(this.seatPos3D(pIdx)); }

  spawnFly3D(fromPos, toPos, cardName, duration = 0.64) {
    if (this.handsOn && this._skipFly) return;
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

  showEmote(pIdx, emoteId) {
    const MAP = {
      sweat:   { emoji: '😅', tag: 'PHEW!' },
      cry:     { emoji: '😭', tag: 'NOOO!' },
      cool:    { emoji: '😎', tag: 'SMOOTH' },
      thumbs:  { emoji: '👍', tag: 'NICE!' },
      popcorn: { emoji: '🍿', tag: 'DRAMA' },
    };
    const info = MAP[emoteId] || { emoji: '😼', tag: '' };
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    let x = 130, y = h - 240;
    const av = this.avatars.get(pIdx);
    if (av) {
      const proj = new THREE.Vector3(av.basePos.x + 0.9, 2.5, av.basePos.z);
      proj.project(this.camera);
      x = Math.max(70, Math.min(w - 70, (proj.x * 0.5 + 0.5) * w));
      y = Math.max(70, Math.min(h - 140, (-proj.y * 0.5 + 0.5) * h));
    }
    const el = document.createElement('div');
    el.className = 'ek-emote-sticker';
    el.innerHTML = `<span class="ek-emote-face">${info.emoji}</span>${info.tag ? `<span class="ek-emote-tag">${info.tag}</span>` : ''}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.labelLayer.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  triggerEvent(ev) {
    const deckPos = new THREE.Vector3(-1.35, 0.72, -0.35);
    const pilePos = new THREE.Vector3(1.35, 0.55, -0.35);
    this._skipFly = !!this.handsOn && (ev.type === 'draw' || ev.type === 'play');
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
      const bob = Math.sin(t * (isCur ? 5.5 : 2.2) + av.idx * 1.7) * (isCur ? 0.14 : 0.04);
      av.group.position.y = Math.max(0, bob);
      // Lively Exploding Kittens 2 squash-and-stretch + 3D turn showing extruded figurine depth
      const squash = 1 + Math.sin(t * (isCur ? 5.5 : 2.2) + av.idx * 1.7) * (isCur ? 0.045 : 0.015);
      av.standee.scale.set(2 - squash, squash, 1);
      av.standee.rotation.y = Math.sin(t * (isCur ? 2.6 : 1.1) + av.idx * 1.3) * (isCur ? 0.22 : 0.12);
      av.standee.rotation.z = Math.sin(t * (isCur ? 3.8 : 1.4) + av.idx) * (isCur ? 0.05 : 0.02);

      // Lively opponent 3D card fan breathing, active-turn lift, and draw/play pop!
      if (av.fanGroup) {
        if (av.fanPop > 0) av.fanPop = Math.max(0, av.fanPop - dt);
        const popScale = 1 + Math.sin((av.fanPop || 0) * Math.PI * 2.2) * 0.18;
        const activeLift = isCur ? 0.14 : 0;
        av.fanGroup.position.y = 0.38 + activeLift + Math.sin(t * (isCur ? 4.2 : 1.9) + av.idx) * 0.035;
        av.fanGroup.rotation.z = Math.sin(t * (isCur ? 3.1 : 1.3) + av.idx * 0.9) * (isCur ? 0.07 : 0.025);
        av.fanGroup.scale.setScalar((isCur ? 1.08 : 1.0) * popScale);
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
// Immediately cut out the bottom-left player avatar if app.js already rendered before stage3d.js finished loading!
(() => {
  const img = document.getElementById('meCutoutImg');
  const raw = img && (img.dataset.rawSrc || img.getAttribute('src'));
  if (img && raw && raw.startsWith('/art/avatars/') && img.dataset.cutoutSrc !== raw) {
    img.dataset.cutoutSrc = raw;
    makeCutoutTexture(raw, dataUrl => { img.src = dataUrl; });
  }
})();
window.initStage3D = function (container) {
  try {
    return new Stage3D(container);
  } catch (e) {
    console.warn('3D Stage unavailable:', e);
    return null;
  }
};
