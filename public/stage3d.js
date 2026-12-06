import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// Fully 3D WebGL Tabletop Stage for Ministry of Paws & Claws (Exploding Kittens 2 style)
const COSTUMES = ['tinfoil', 'judge', 'wizard', 'diver', 'chef', 'propeller', 'viking', 'robot'];
const FUR_COLORS = [0xe88b3a, 0xd9b88c, 0xd8a8a8, 0x8b5a2b, 0x2a2d34, 0xf2c96b, 0xc78950, 0xf0ece4];
const SUIT_COLORS = [0x1b6b7a, 0x3b3054, 0x7a288a, 0x1c7c4a, 0xb82442, 0x2b5b84, 0xd96b27, 0x3b6e5c];

function hashStr(s, seed = 0) {
  let h = seed;
  for (const ch of String(s || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

class Stage3D {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x141010);
    this.scene.fog = new THREE.FogExp2(0x141010, 0.032);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 100);
    // Low, close Exploding Kittens tabletop perspective: avatars tower over the far rim, table fills center!
    this.camera.position.set(0, 6.8, 10.2);
    this.camera.lookAt(0, 0.15, -1.1);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Floating HTML labels projected over 3D seats
    this.labelLayer = document.createElement('div');
    this.labelLayer.className = 'stage3d-labels';
    container.appendChild(this.labelLayer);

    this.texLoader = new THREE.TextureLoader();
    this.texCache = new Map();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-9, -9);

    this.avatars = new Map(); // playerIdx -> { group, head, eyes, paw, hatProp, fanGroup, ring, labelEl, basePos, angle, recoil, isBot, name }
    this.flyers = [];         // active 3D flying cards / arrows
    this.discardMeshes = [];  // 3D cards stacked on play pile
    this.hoveredIdx = null;
    this.pickCallback = null;
    this.pickAllowed = new Set();
    this.lastState = null;
    this.clock = new THREE.Clock();

    this.buildLightsAndTable();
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

  buildLightsAndTable() {
    // Ambient & warm overhead spotlight
    this.scene.add(new THREE.HemisphereLight(0xffe8c2, 0x1d1820, 0.72));

    const spot = new THREE.SpotLight(0xfff0cc, 58, 35, Math.PI / 3.4, 0.45, 1.4);
    spot.position.set(0, 11.5, 2.5);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0005;
    this.scene.add(spot);

    const rim = new THREE.DirectionalLight(0x7cc8ff, 0.65);
    rim.position.set(-7, 6, -8);
    this.scene.add(rim);

    // Active-turn spotlight that glides to whoever's turn it is
    this.turnLight = new THREE.PointLight(0xffd15c, 8, 8);
    this.turnLight.position.set(0, 3.5, 0);
    this.scene.add(this.turnLight);

    // Round 3D Wooden Table with Green Felt Surface
    const tableGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b2a14, roughness: 0.45, metalness: 0.12 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a238, roughness: 0.3, metalness: 0.75 });
    const feltMat = new THREE.MeshStandardMaterial({ color: 0x1c523c, roughness: 0.9, metalness: 0.02 });

    // Wooden outer rim
    const rimMesh = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.85, 0.55, 48), woodMat);
    rimMesh.position.y = -0.28;
    rimMesh.receiveShadow = true;
    tableGroup.add(rimMesh);

    // Brass trim ring
    const trim = new THREE.Mesh(new THREE.TorusGeometry(5.15, 0.07, 12, 64), brassMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.02;
    tableGroup.add(trim);

    // Green felt tabletop
    const felt = new THREE.Mesh(new THREE.CylinderGeometry(5.12, 5.12, 0.08, 48), feltMat);
    felt.position.y = -0.02;
    felt.receiveShadow = true;
    tableGroup.add(felt);

    // Center spotlight mat ring
    const centerRing = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.84, 48), new THREE.MeshBasicMaterial({ color: 0xffd15c, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.03;
    tableGroup.add(centerRing);

    // Pedestal leg underneath
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 2.2, 4.5, 24), woodMat);
    leg.position.y = -2.8;
    tableGroup.add(leg);

    this.scene.add(tableGroup);

    // 3D Draw Deck (center-left of table)
    this.deckGroup = new THREE.Group();
    this.deckGroup.position.set(-1.05, 0.04, 0.25);
    const deckSideMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc5, roughness: 0.7 });
    const deckTopMat = new THREE.MeshStandardMaterial({ color: 0x1e262e, roughness: 0.5 });
    this.deckMesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 1.55), [deckSideMat, deckSideMat, deckTopMat, deckSideMat, deckSideMat, deckSideMat]);
    this.deckMesh.position.y = 0.275;
    this.deckMesh.castShadow = true;
    this.deckMesh.receiveShadow = true;
    this.deckGroup.add(this.deckMesh);

    // Gold border trim on top of deck
    const deckTrim = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 24), new THREE.MeshBasicMaterial({ color: 0xffd15c, side: THREE.DoubleSide }));
    deckTrim.rotation.x = -Math.PI / 2;
    deckTrim.position.y = 0.56;
    this.deckGroup.add(deckTrim);
    this.deckTrim = deckTrim;
    this.scene.add(this.deckGroup);

    // 3D Play / Discard Pile (center-right of table)
    this.pileGroup = new THREE.Group();
    this.pileGroup.position.set(1.05, 0.04, 0.25);
    const pileBase = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.75), new THREE.MeshBasicMaterial({ color: 0x0e2c20, side: THREE.DoubleSide }));
    pileBase.rotation.x = -Math.PI / 2;
    pileBase.position.y = 0.01;
    this.pileGroup.add(pileBase);
    this.scene.add(this.pileGroup);
  }

  buildAvatar(player, seatAngle) {
    const h = hashStr(player.name, player.idx);
    const isCat = h % 2 === 0;
    const costume = COSTUMES[h % COSTUMES.length];
    const furMat = new THREE.MeshStandardMaterial({ color: FUR_COLORS[h % FUR_COLORS.length], roughness: 0.72 });
    const suitMat = new THREE.MeshStandardMaterial({ color: SUIT_COLORS[(h >> 2) % SUIT_COLORS.length], roughness: 0.55 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd15c, roughness: 0.25, metalness: 0.7 });

    const group = new THREE.Group();
    const radius = 5.45;
    const px = Math.sin(seatAngle) * radius;
    const pz = -Math.cos(seatAngle) * radius;
    group.position.set(px, 0, pz);
    group.lookAt(0, 0, 0);

    // Selection / Active ring on the felt
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.28, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd15c, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.05, 0.4);
    group.add(ring);

    // Bouncing 3D Target Pointer Cone above head (visible when targetable!)
    const pointer = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.75, 12),
      new THREE.MeshStandardMaterial({ color: 0xff5733, emissive: 0xaa2200, roughness: 0.3 })
    );
    pointer.rotation.x = Math.PI;
    pointer.position.set(0, 3.65, 0);
    pointer.visible = false;
    group.add(pointer);

    // Body (chunky cartoon torso)
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 0.85, 8, 16), suitMat);
    body.position.set(0, 0.75, 0);
    body.castShadow = true;
    group.add(body);

    // Tie / Collar
    const tie = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0xd93829 }));
    tie.rotation.x = Math.PI;
    tie.position.set(0, 0.92, 0.65);
    group.add(tie);

    // Head group (bobs & looks around!)
    const head = new THREE.Group();
    head.position.set(0, 1.85, 0.05);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.66, 20, 18), furMat);
    skull.scale.set(1.08, 0.98, 1.0);
    skull.castShadow = true;
    head.add(skull);

    // Snout / Nose
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf7e7d2, roughness: 0.8 }));
    snout.scale.set(1.2, 0.85, 1.1);
    snout.position.set(0, -0.1, 0.56);
    head.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), darkMat);
    nose.position.set(0, -0.02, 0.76);
    head.add(nose);

    // Big goofy Oatmeal eyes
    const eyes = [];
    for (const sx of [-0.25, 0.25]) {
      const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), whiteMat);
      eyeW.position.set(sx, 0.14, 0.52);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), darkMat);
      pupil.position.set(sx * 0.95, 0.14, 0.69);
      head.add(eyeW, pupil);
      eyes.push(pupil);
    }

    // Cat ears vs floppy Dog ears
    if (isCat) {
      for (const sx of [-0.42, 0.42]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 4), furMat);
        ear.position.set(sx, 0.58, 0);
        ear.rotation.z = -sx * 0.6;
        ear.castShadow = true;
        head.add(ear);
      }
    } else {
      for (const sx of [-0.62, 0.62]) {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.45, 6, 10), furMat);
        ear.position.set(sx, 0.08, -0.02);
        ear.rotation.z = sx * 0.35;
        ear.castShadow = true;
        head.add(ear);
      }
    }

    // Wacky 3D Costume Hat!
    let hatProp = null;
    if (costume === 'tinfoil') {
      const foil = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.95, 7), new THREE.MeshStandardMaterial({ color: 0xd0d8e0, metalness: 0.88, roughness: 0.25 }));
      foil.position.set(0, 0.88, 0);
      head.add(foil);
    } else if (costume === 'wizard') {
      const wizMat = new THREE.MeshStandardMaterial({ color: 0x6b21a8, roughness: 0.5 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.78, 0.08, 18), wizMat);
      brim.position.set(0, 0.56, 0);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.05, 14), wizMat);
      cone.position.set(0.06, 1.05, 0); cone.rotation.z = -0.15;
      head.add(brim, cone);
    } else if (costume === 'chef') {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 12), whiteMat);
      puff.position.set(0, 0.95, 0); puff.scale.set(1.15, 0.85, 1.1);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.32, 16), whiteMat);
      band.position.set(0, 0.62, 0);
      head.add(band, puff);
    } else if (costume === 'propeller') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe63946 }));
      cap.position.set(0, 0.45, 0);
      const blades = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.14), goldMat);
      blades.position.set(0, 1.04, 0);
      head.add(cap, blades);
      hatProp = blades; // spins continuously!
    } else if (costume === 'viking') {
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x707882, metalness: 0.7, roughness: 0.3 }));
      helm.position.set(0, 0.45, 0);
      head.add(helm);
      for (const sx of [-0.52, 0.52]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 10), new THREE.MeshStandardMaterial({ color: 0xf4ebd0 }));
        horn.position.set(sx, 0.78, 0);
        horn.rotation.z = -sx * 1.1;
        head.add(horn);
      }
    } else if (costume === 'robot') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.05), new THREE.MeshStandardMaterial({ color: 0xc29b6c, roughness: 0.9 }));
      box.position.set(0, 0.75, 0);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), darkMat);
      ant.position.set(0, 1.2, 0);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2200 }));
      bulb.position.set(0, 1.48, 0);
      head.add(box, ant, bulb);
    } else if (costume === 'diver') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 14), new THREE.MeshStandardMaterial({ color: 0xb8860b, metalness: 0.8, roughness: 0.3, transparent: true, opacity: 0.45 }));
      dome.position.set(0, 0.08, 0);
      head.add(dome);
    } else {
      // Judge wig
      for (const [x, y, z] of [[-0.55, 0.3, 0], [0.55, 0.3, 0], [-0.4, 0.6, 0], [0.4, 0.6, 0], [0, 0.68, 0]]) {
        const curl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), whiteMat);
        curl.position.set(x, y, z);
        head.add(curl);
      }
    }
    group.add(head);

    // Pointing Paw / Arm (reaches out forward when attacking!)
    const paw = new THREE.Group();
    paw.position.set(0.72, 1.05, 0.25);
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.6, 6, 10), furMat);
    armMesh.rotation.x = Math.PI / 2;
    armMesh.position.z = 0.3;
    paw.add(armMesh);
    group.add(paw);

    // 3D Fanned Hand of Cards held in front of avatar on the table
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, 0.52, 1.25);
    group.add(fanGroup);

    // Invisible click hitbox for easy raycasting
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.2, 12), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.5;
    hit.userData.playerIdx = player.idx;
    group.add(hit);

    // Scale up 3D avatars so they tower proudly around the table!
    group.scale.setScalar(1.28);

    // Floating HTML nameplate (clickable to target in 3D!)
    const labelEl = document.createElement('div');
    labelEl.className = 'stage3d-tag';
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
      group, head, eyes, paw, hatProp, fanGroup, ring, pointer, hit, labelEl,
      basePos: new THREE.Vector3(px, 0, pz),
      angle: seatAngle,
      recoil: 0,
      pointTimer: 0,
      lastHandCount: -1,
    };
  }

  updateFan(av, count) {
    if (av.lastHandCount === count) return;
    av.lastHandCount = count;
    while (av.fanGroup.children.length) av.fanGroup.remove(av.fanGroup.children[0]);
    const n = Math.min(count, 10);
    const cardMat = new THREE.MeshStandardMaterial({ color: 0x1c232b, roughness: 0.5 });
    const cardGeo = new THREE.BoxGeometry(0.46, 0.64, 0.03);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(cardGeo, cardMat);
      const t = n > 1 ? (i / (n - 1)) - 0.5 : 0;
      m.position.set(t * Math.min(1.6, n * 0.24), Math.abs(t) * -0.1, -Math.abs(t) * 0.12);
      m.rotation.z = -t * 0.45;
      m.rotation.x = -0.25;
      m.castShadow = true;
      av.fanGroup.add(m);
    }
  }

  syncState(state) {
    this.lastState = state;
    if (!state || !state.players || !state.players.length) return;

    // Update 3D deck height
    const deckRatio = Math.max(0.12, Math.min(1, (state.deckCount || 0) / 80));
    this.deckMesh.scale.y = deckRatio;
    this.deckMesh.position.y = 0.275 * deckRatio;
    this.deckTrim.position.y = 0.55 * deckRatio + 0.01;
    this.deckTrim.material.color.setHex((state.deckCount <= 18 || state.crises >= 3) ? 0xff5733 : 0xffd15c);

    // Arrange players around the 3D table: me at the bottom (camera side), opponents fanned across the far arc!
    const players = state.players;
    const meIdx = state.meIdx >= 0 ? state.meIdx : 0;
    const orderedOpps = [];
    for (let k = 1; k < players.length; k++) {
      orderedOpps.push(players[(meIdx + k) % players.length]);
    }

    // Rebuild avatars if player count changed
    if (this.avatars.size !== orderedOpps.length) {
      for (const av of this.avatars.values()) {
        this.scene.remove(av.group);
        av.labelEl.remove();
      }
      this.avatars.clear();
      const span = orderedOpps.length === 1 ? 0 : Math.min(Math.PI * 0.78, orderedOpps.length * 0.62);
      orderedOpps.forEach((p, idx) => {
        const angle = orderedOpps.length === 1 ? 0 : -span / 2 + (idx / (orderedOpps.length - 1)) * span;
        this.avatars.set(p.idx, this.buildAvatar(p, angle));
      });
    }

    // Update each opponent's 3D state & nameplate
    for (const p of orderedOpps) {
      const av = this.avatars.get(p.idx);
      if (!av) continue;
      av.group.visible = true;
      av.group.scale.setScalar(p.alive ? 1.28 : 0.72);
      this.updateFan(av, p.alive ? p.handCount : 0);

      const isCur = state.cur === p.idx && state.phase === 'playing';
      const canPick = this.pickAllowed.has(p.idx);
      av.pointer.visible = canPick;
      if (canPick) {
        av.ring.material.color.setHex(this.hoveredIdx === p.idx ? 0x4cd97b : 0xff5733);
        av.ring.material.opacity = 0.9;
      } else if (isCur) {
        av.ring.material.color.setHex(0xffd15c);
        av.ring.material.opacity = 0.78;
      } else {
        av.ring.material.opacity = 0;
      }

      const bizStr = p.biz && p.biz.length ? ` • 🏢 ${p.biz.join(', ')}` : '';
      av.labelEl.className = 'stage3d-tag' + (isCur ? ' active' : '') + (canPick ? ' targetable' : '') + (!p.alive ? ' dead' : '');
      av.labelEl.innerHTML = `<b>${p.name}${p.isBot ? ' 🤖' : ''}</b><span>🃏 ${p.handCount}${p.trapCount ? ` • 🪤 ${p.trapCount}` : ''}${p.alive && p.handCount === 1 ? ' 👑' : ''}${bizStr}</span>`;
    }

    // Move turn spotlight
    const curAv = this.avatars.get(state.cur);
    if (curAv) {
      this.turnLight.position.set(curAv.basePos.x * 0.75, 3.8, curAv.basePos.z * 0.75);
    } else {
      this.turnLight.position.set(0, 3.6, 3.6);
    }

    // Update center Play Pile top card texture
    const topCard = state.tablePlays && state.tablePlays[0] && state.tablePlays[0].cards && state.tablePlays[0].cards[0];
    if (topCard && topCard !== this.lastTopPileCard) {
      this.lastTopPileCard = topCard;
      this.addCardToPile(topCard);
    }
  }

  addCardToPile(cardName) {
    let url = null;
    if (cardName === '__TRAP__') url = null;
    else if (cardName.startsWith('CRISIS:')) url = `/art/CRISIS_${cardName.split(':')[1]}.jpg`;
    else url = `/art/${cardName}.jpg`;

    const tex = url ? this.getTexture(url) : null;
    const mat = tex
      ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })
      : new THREE.MeshStandardMaterial({ color: 0xb82442, roughness: 0.5 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.03, 1.56), [
      new THREE.MeshStandardMaterial({ color: 0x111111 }),
      new THREE.MeshStandardMaterial({ color: 0x111111 }),
      mat,
      new THREE.MeshStandardMaterial({ color: 0x111111 }),
      new THREE.MeshStandardMaterial({ color: 0x111111 }),
      new THREE.MeshStandardMaterial({ color: 0x111111 }),
    ]);
    mesh.position.set((Math.random() - 0.5) * 0.18, 0.03 + this.discardMeshes.length * 0.032, (Math.random() - 0.5) * 0.18);
    mesh.rotation.y = (Math.random() - 0.5) * 0.35;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.pileGroup.add(mesh);
    this.discardMeshes.push(mesh);
    if (this.discardMeshes.length > 8) {
      const old = this.discardMeshes.shift();
      this.pileGroup.remove(old);
      this.discardMeshes.forEach((m, i) => { m.position.y = 0.03 + i * 0.032; });
    }
  }

  seatPos3D(pIdx) {
    const av = this.avatars.get(pIdx);
    if (av) return new THREE.Vector3(av.basePos.x * 0.78, 1.1, av.basePos.z * 0.78);
    return new THREE.Vector3(0, 1.0, 5.2); // human seat at bottom camera edge
  }

  spawnFly3D(fromPos, toPos, cardName, duration = 0.62) {
    let url = null;
    if (cardName && cardName !== '__TRAP__') {
      url = cardName.startsWith('CRISIS:') ? `/art/CRISIS_${cardName.split(':')[1]}.jpg` : `/art/${cardName}.jpg`;
    }
    const tex = url ? this.getTexture(url) : null;
    const topMat = tex
      ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
      : new THREE.MeshStandardMaterial({ color: cardName === '__TRAP__' ? 0xb82442 : 0x1e262e, roughness: 0.5 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 1.48), topMat);
    mesh.castShadow = true;
    mesh.position.copy(fromPos);
    this.scene.add(mesh);
    this.flyers.push({ mesh, from: fromPos.clone(), to: toPos.clone(), t: 0, dur: duration, spin: (Math.random() - 0.5) * 3 });
  }

  showSpeech(pIdx, text) {
    const av = this.avatars.get(pIdx);
    if (!av || !text) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const proj = new THREE.Vector3(av.group.position.x, 4.2, av.group.position.z);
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
    const deckPos = new THREE.Vector3(-1.05, 0.65, 0.25);
    const pilePos = new THREE.Vector3(1.05, 0.5, 0.25);
    if (ev.type === 'draw') {
      this.spawnFly3D(deckPos, this.seatPos3D(ev.playerIdx), null, 0.56);
    } else if (ev.type === 'crisis') {
      const cn = ev.cards && ev.cards[0];
      this.spawnFly3D(deckPos, pilePos, cn, 0.65);
      this.showSpeech(ev.playerIdx, ev.reinsert ? 'DEFUSED!' : 'BOOM!!');
      if (ev.reinsert) {
        setTimeout(() => this.spawnFly3D(pilePos, deckPos, cn, 0.6), 650);
      }
    } else if (ev.type === 'play') {
      const from = this.seatPos3D(ev.playerIdx);
      const cn = ev.cards && ev.cards[0];
      this.spawnFly3D(from, pilePos, cn, 0.64);
      this.showSpeech(ev.playerIdx, ev.label || cn || 'PLAY!');
      const atkAv = this.avatars.get(ev.playerIdx);
      if (atkAv) atkAv.pointTimer = 0.9;
      if (ev.targetIdx !== null && ev.targetIdx !== undefined) {
        const vicAv = this.avatars.get(ev.targetIdx);
        if (vicAv) vicAv.recoil = 0.7;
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

    // Animate 3D avatars (breathing, active-turn excitement, propeller hats, pointing paw, recoil)
    const w = this.container.clientWidth || 960;
    const h = this.container.clientHeight || 420;
    for (const av of this.avatars.values()) {
      const isCur = this.lastState && this.lastState.cur === av.idx;
      const bob = Math.sin(t * (isCur ? 5.2 : 2.1) + av.idx * 1.7) * (isCur ? 0.14 : 0.05);
      av.group.position.y = Math.max(0, bob);
      av.head.rotation.y = Math.sin(t * 1.2 + av.idx) * 0.22;
      av.head.rotation.z = Math.sin(t * 1.8 + av.idx) * 0.06;

      if (av.hatProp) av.hatProp.rotation.y += dt * 9;

      if (av.pointTimer > 0) {
        av.pointTimer = Math.max(0, av.pointTimer - dt);
        av.paw.position.z = 0.25 + Math.sin(av.pointTimer * Math.PI) * 0.75;
      } else {
        av.paw.position.z = 0.25;
      }

      if (av.recoil > 0) {
        av.recoil = Math.max(0, av.recoil - dt);
        av.group.position.x = av.basePos.x + Math.sin(av.recoil * 36) * 0.22;
      } else {
        av.group.position.x = av.basePos.x;
      }

      if (av.pointer.visible) {
        av.pointer.position.y = 3.55 + Math.sin(t * 7) * 0.22;
        av.pointer.rotation.y += dt * 3;
      }

      // Project floating HTML nameplate above each 3D character
      const proj = new THREE.Vector3(av.group.position.x, 3.15, av.group.position.z);
      proj.project(this.camera);
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h;
      av.labelEl.style.left = `${sx}px`;
      av.labelEl.style.top = `${sy}px`;
    }

    // Animate 3D flying cards
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      f.t += dt / f.dur;
      if (f.t >= 1) {
        this.scene.remove(f.mesh);
        this.flyers.splice(i, 1);
      } else {
        const u = 1 - Math.pow(1 - f.t, 3);
        f.mesh.position.lerpVectors(f.from, f.to, u);
        f.mesh.position.y += Math.sin(u * Math.PI) * 2.2;
        f.mesh.rotation.y = f.spin * u;
        f.mesh.rotation.x = Math.sin(u * Math.PI) * 0.5;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.initStage3D = function (container) {
  try {
    return new Stage3D(container);
  } catch (e) {
    console.warn('3D Stage unavailable:', e);
    return null;
  }
};
