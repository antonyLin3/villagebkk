import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildCharacter } from '../character.js';

/**
 * Builds the animated 3D city inside `container`.
 * Returns controls for the UI and a dispose() for unmounting.
 */
export function createCity(container, { night: startNight = false, onClock } = {}) {

  /* ---------- renderer / scene ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const DAY_SKY = new THREE.Color(0xbfe3f2), NIGHT_SKY = new THREE.Color(0x151c36);
  scene.background = DAY_SKY.clone();
  scene.fog = new THREE.Fog(DAY_SKY.clone(), 140, 280);

  const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.5, 700);
  camera.position.set(88, 72, 98);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 15;
  controls.maxDistance = 240;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.5;

  const hemi = new THREE.HemisphereLight(0xffffff, 0x8fbf7a, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.7);
  sun.position.set(60, 100, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 280 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);

  /* ---------- helpers ---------- */
  const nightMats = [];                       // [material, max emissive intensity]
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
  const glow = (c, max = 1.5) => { const m = mat(c, { emissive: c, emissiveIntensity: 0 }); nightMats.push([m, max]); return m; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rand = (a, b) => a + Math.random() * (b - a);

  function add(mesh, x, y, z, parent = scene) {
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const box = (w, h, d, m, x = 0, y = 0, z = 0, p = scene) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z, p);
  const cyl = (rt, rb, h, m, x = 0, y = 0, z = 0, p = scene, s = 16) => add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m), x, y, z, p);
  const sphere = (r, m, x = 0, y = 0, z = 0, p = scene) => add(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m), x, y, z, p);
  const group = (x = 0, y = 0, z = 0, ry = 0, p = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g; };

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function sign(text, w, h, bg = '#fff6e6', fg = '#5a3a22') {
    const H = Math.round(512 * h / w);
    const t = canvasTex(512, H, (x) => {
      x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, 504, H - 8, H * 0.3); x.fill();
      x.lineWidth = 8; x.strokeStyle = fg; x.stroke();
      let size = H * 0.55;
      x.font = `800 ${size}px system-ui, sans-serif`;
      while (x.measureText(text).width > 460) { size -= 3; x.font = `800 ${size}px system-ui, sans-serif`; }
      x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, H / 2 + 3);
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }));
  }
  function placeSign(text, w, h, x, y, z, ry = 0, bg, fg) {
    const s = sign(text, w, h, bg, fg); s.position.set(x, y, z); s.rotation.y = ry; scene.add(s); return s;
  }
  const stripeTex = (a, b) => canvasTex(128, 32, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * 16, 0, 16, 32); } });

  /* ---------- city layout ---------- */
  const ROADS = [-45, -15, 15, 45];      // road centre lines (both axes)
  const HALF = 70, LEN = HALF * 2;       // road length, cars wrap around
  const BLOCKS = [-30, 0, 30];           // block centres, each 22 x 22
  const SLAB = 0.25;                     // sidewalk height

  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), mat(0x9fd38a));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // roads
  const roadMat = mat(0x4a4f5a, { roughness: 0.95 });
  for (const c of ROADS) {
    const h = new THREE.Mesh(new THREE.PlaneGeometry(LEN, 8), roadMat); h.rotation.x = -Math.PI / 2; h.position.set(0, 0.02, c); h.receiveShadow = true; scene.add(h);
    const v = new THREE.Mesh(new THREE.PlaneGeometry(8, LEN), roadMat); v.rotation.x = -Math.PI / 2; v.position.set(c, 0.021, 0); v.receiveShadow = true; scene.add(v);
  }
  function instanced(geo, m, list) {
    const im = new THREE.InstancedMesh(geo, m, list.length), d = new THREE.Object3D();
    list.forEach((p, i) => { d.position.set(p[0], p[1], p[2]); d.rotation.set(0, p[3] || 0, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.receiveShadow = true; scene.add(im); return im;
  }
  const nearCross = v => ROADS.some(I => Math.abs(v - I) < 6);
  const dashes = [], stripes = [];
  for (const c of ROADS) {
    for (let s = -HALF + 2; s < HALF; s += 4) if (!nearCross(s)) { dashes.push([s, 0.04, c, 0]); dashes.push([c, 0.04, s, Math.PI / 2]); }
    for (const I of ROADS) for (const side of [-6.2, 6.2]) for (let k = -3; k <= 3; k++) {
      stripes.push([I + side, 0.04, c + k * 1.1, 0]);           // crossing the E-W road
      stripes.push([c + k * 1.1, 0.04, I + side, Math.PI / 2]); // crossing the N-S road
    }
  }
  instanced(new THREE.BoxGeometry(2, 0.02, 0.2), mat(0xffd166), dashes);
  instanced(new THREE.BoxGeometry(1.8, 0.02, 0.5), mat(0xf4f4f4), stripes);

  // blocks (sidewalk slabs)
  const walkMat = mat(0xddd5c7), grassMat = mat(0x8fcf74), plazaMat = mat(0xeadfca);
  for (const bx of BLOCKS) for (const bz of BLOCKS) box(22, SLAB, 22, walkMat, bx, SLAB / 2, bz);
  const lawn = (bx, bz, m = grassMat) => box(19, 0.06, 19, m, bx, SLAB + 0.03, bz);

  /* ---------- props ---------- */
  const trunkMat = mat(0x8a5a3b);
  const leafMats = [mat(0x6fbf5a, { flatShading: true }), mat(0x4fa64a, { flatShading: true }), mat(0x86cc5e, { flatShading: true }), mat(0xf4a7c0, { flatShading: true })];
  function tree(x, z, s = 1, y = SLAB) {
    const g = group(x, y, z);
    cyl(0.2 * s, 0.28 * s, 1.6 * s, trunkMat, 0, 0.8 * s, 0, g, 6);
    add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.3 * s, 0), pick(leafMats)), 0, 2.4 * s, 0, g);
  }
  const lampMat = glow(0xffd98a, 2.2), poleMat = mat(0x5b6270, { metalness: 0.4 });
  function lamp(x, z) {
    cyl(0.08, 0.1, 4, poleMat, x, SLAB + 2, z, scene, 6);
    sphere(0.3, lampMat, x, SLAB + 4.1, z);
  }
  function bench(x, z, ry = 0) {
    const g = group(x, SLAB, z, ry);
    box(1.8, 0.12, 0.5, mat(0xb07a4a), 0, 0.5, 0, g);
    box(1.8, 0.5, 0.1, mat(0xb07a4a), 0, 0.8, -0.22, g);
    box(0.1, 0.5, 0.4, poleMat, -0.8, 0.25, 0, g); box(0.1, 0.5, 0.4, poleMat, 0.8, 0.25, 0, g);
  }
  function umbrellaTable(x, z, color) {
    cyl(0.6, 0.6, 0.08, mat(0xffffff), x, SLAB + 0.8, z);
    cyl(0.05, 0.05, 2.2, poleMat, x, SLAB + 1.1, z, scene, 6);
    add(new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.6, 8), mat(color)), x, SLAB + 2.4, z);
    for (const a of [0, Math.PI]) box(0.4, 0.5, 0.4, mat(0xf0e6d6), x + Math.cos(a) * 1, SLAB + 0.25, z + Math.sin(a) * 1);
  }

  // street lamps on block corners, trees on block edges
  for (const bx of BLOCKS) for (const bz of BLOCKS) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) lamp(bx + sx * 10.6, bz + sz * 10.6);
  }
  // countryside around the city
  for (let i = 0; i < 160; i++) {
    const x = rand(-110, 110), z = rand(-110, 110);
    if (Math.abs(x) < 57 && Math.abs(z) < 57) continue;
    if (ROADS.some(c => Math.abs(x - c) < 5.5 || Math.abs(z - c) < 5.5)) continue;
    tree(x, z, rand(0.9, 1.6), 0);
  }

  /* ---------- buildings ---------- */
  function shade(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return c; }
  function towerMats(w, h, d, base) {
    const floors = Math.max(2, Math.floor(h / 2.6));
    const mk = (cols) => {
      const lit = [];
      for (let i = 0; i < cols * floors; i++) lit.push(Math.random() < 0.55);
      const draw = (onlyLit) => (x, W, H) => {
        x.fillStyle = onlyLit ? '#000' : base; x.fillRect(0, 0, W, H);
        for (let i = 0; i < cols; i++) for (let j = 0; j < floors; j++) {
          const l = lit[i * floors + j];
          if (onlyLit && !l) continue;
          x.fillStyle = onlyLit ? '#ffd27a' : (l ? '#f3e4b5' : '#8fb6cc');
          x.fillRect(i * 32 + 7, j * 32 + 6, 18, 20);
        }
      };
      const m = new THREE.MeshStandardMaterial({
        map: canvasTex(cols * 32, floors * 32, draw(false)),
        emissiveMap: canvasTex(cols * 32, floors * 32, draw(true)),
        emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85,
      });
      nightMats.push([m, 1.1]); return m;
    };
    const mw = mk(Math.max(2, Math.round(w / 2))), md = mk(Math.max(2, Math.round(d / 2)));
    const top = mat(shade(base, 0.85));
    return [md, md, top, top, mw, mw];
  }
  function tower(x, z, w, d, h, base) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), towerMats(w, h, d, base));
    add(m, x, SLAB + h / 2, z);
    box(w + 0.3, 0.4, d + 0.3, mat(shade(base, 0.7)), x, SLAB + h + 0.2, z);            // roof rim
    if (Math.random() < 0.7) cyl(0.9, 0.9, 1.6, mat(0x9aa3ad), x + w * 0.2, SLAB + h + 1.2, z - d * 0.2, scene, 10); // water tank
    box(1.2, 0.8, 1, mat(0xc9ced6), x - w * 0.25, SLAB + h + 0.8, z + d * 0.2);           // AC unit
  }
  function house(x, z, w, d, wallC, roofC, ry = 0) {
    const g = group(x, SLAB, z, ry);
    box(w, 3, d, mat(wallC), 0, 1.5, 0, g);
    const roof = add(new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.75, 2, 4), mat(roofC, { flatShading: true })), 0, 4, 0, g);
    roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    box(0.9, 1.6, 0.1, mat(0x8a5a3b), 0, 0.8, d / 2 + 0.05, g);
    for (const sx of [-1, 1]) box(0.9, 0.8, 0.1, glow(0xffe3a3, 0.9), sx * w * 0.3, 1.9, d / 2 + 0.05, g);
    return g;
  }

  /* (-30,-30) Restaurant */
  {
    const cx = -30, cz = -30;
    box(13, 6, 7, mat(0xfff1dc), cx, SLAB + 3, cz - 3);
    box(13.6, 0.6, 7.6, mat(0xc8553d), cx, SLAB + 6.3, cz - 3);
    for (let i = -2; i <= 2; i++) box(1.6, 2, 0.1, glow(0xffd9a0, 1), cx + i * 2.4, SLAB + 2.2, cz + 0.55);
    const aw = add(new THREE.Mesh(new THREE.BoxGeometry(13, 0.15, 2.2), new THREE.MeshStandardMaterial({ map: stripeTex('#e64b4b', '#ffffff') })), cx, SLAB + 3.9, cz + 1.4);
    aw.rotation.x = 0.35;
    placeSign("🍜 Ton's Kitchen", 9, 1.8, cx, SLAB + 5.2, cz + 0.6, 0, '#c8553d', '#fff6e6');
    umbrellaTable(cx - 5, cz + 5, 0xe64b4b); umbrellaTable(cx - 1.5, cz + 6, 0xffffff);
    umbrellaTable(cx + 2, cz + 5, 0xe64b4b); umbrellaTable(cx + 5.5, cz + 6.2, 0xffd166);
    // small street-food stall next door
    box(3, 1, 1.6, mat(0x5aa9e6), cx + 7.5, SLAB + 0.5, cz - 7.5);
    box(3.4, 0.15, 2, mat(0xffd166), cx + 7.5, SLAB + 2.4, cz - 7.5);
    placeSign('Som Tam', 2.6, 0.7, cx + 7.5, SLAB + 2.9, cz - 6.5);
  }

  /* (0,-30) Coffee shop + bakery */
  let steam = [];
  {
    const cx = 0, cz = -30;
    box(7, 5, 6, mat(0x9c6b4a), cx - 4, SLAB + 2.5, cz - 3);
    box(7.6, 0.4, 6.6, mat(0x5e3b26), cx - 4, SLAB + 5.2, cz - 3);
    box(5, 2.2, 0.1, glow(0xffdca8, 1), cx - 4, SLAB + 1.8, cz + 0.05);
    placeSign("☕ Mali's Café", 6, 1.3, cx - 4, SLAB + 4, cz + 0.1, 0, '#fff6e6', '#5e3b26');
    // giant cup on the roof
    const cup = group(cx - 4, SLAB + 5.4, cz - 3);
    cyl(1.8, 1.3, 2.6, mat(0xffffff), 0, 1.3, 0, cup, 24);
    cyl(1.7, 1.7, 0.1, mat(0x6b3e1f), 0, 2.58, 0, cup, 24);
    const handle = add(new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.18, 8, 16), mat(0xffffff)), 1.8, 1.4, 0, cup);
    handle.rotation.y = 0;
    for (let i = 0; i < 6; i++) {
      const s = sphere(0.35, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }), 0, 0, 0, cup);
      s.castShadow = false; s.userData.t = i / 6; steam.push(s);
    }
    for (const [x, z] of [[-6, 3.5], [-2.5, 4.5], [-6, 7]]) umbrellaTable(cx + x, cz + z, 0x06d6a0);

    // bakery
    box(6, 4.2, 6, mat(0xffc8dd), cx + 5, SLAB + 2.1, cz - 3);
    box(6.6, 0.4, 6.6, mat(0xff8fab), cx + 5, SLAB + 4.4, cz - 3);
    box(4, 1.8, 0.1, glow(0xffe0b0, 1), cx + 5, SLAB + 1.6, cz + 0.05);
    const aw = add(new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 1.6), new THREE.MeshStandardMaterial({ map: stripeTex('#ff8fab', '#ffffff') })), cx + 5, SLAB + 3.1, cz + 0.8);
    aw.rotation.x = 0.35;
    placeSign('🥐 Cat Bakery', 5, 1.1, cx + 5, SLAB + 3.8, cz + 0.12, 0, '#ffffff', '#d6457a');
    bench(cx + 5, cz + 4.5);
  }

  /* (30,-30) office towers */
  tower(25, -35, 7, 7, 26, '#cfd9e6');
  tower(35, -35, 6, 6, 18, '#f2d7b6');
  tower(25.5, -24.5, 6, 6, 14, '#d9e8d2');
  tower(35, -25, 7, 6, 22, '#e9cfd6');

  /* (-30,0) towers + apartments */
  tower(-35, -5, 7, 7, 30, '#c9d6ea');
  tower(-25, -4.5, 6, 6, 16, '#f0e0c0');
  tower(-30, 5.5, 16, 6, 10, '#e8d2c4');

  /* (0,0) central plaza with fountain */
  let fountainWater;
  {
    lawn(0, 0, plazaMat);
    for (const [x, z] of [[-6.5, -6.5], [6.5, -6.5], [-6.5, 6.5], [6.5, 6.5], [-7.5, 0], [7.5, 0]]) tree(x, z, 1.1);
    cyl(4, 4.2, 0.8, mat(0xcfc6b8), 0, SLAB + 0.4, 0, scene, 32);
    cyl(3.6, 3.6, 0.1, mat(0x6ec6ff, { roughness: 0.2 }), 0, SLAB + 0.75, 0, scene, 32);
    cyl(0.5, 0.7, 2.2, mat(0xcfc6b8), 0, SLAB + 1.6, 0, scene, 16);
    fountainWater = add(new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.2, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.65, side: THREE.DoubleSide })), 0, SLAB + 3.2, 0);
    fountainWater.rotation.x = Math.PI;
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) bench(Math.cos(a) * 6, Math.sin(a) * 6, -a + Math.PI / 2);
  }

  /* (30,0) Cinema with blinking marquee */
  const marqueeBulbs = [];
  {
    const cx = 30, cz = 0;
    box(17, 9, 10, mat(0x3d405b), cx, SLAB + 4.5, cz - 2);
    box(17.4, 0.5, 10.4, mat(0x2b2d42), cx, SLAB + 9.2, cz - 2);
    box(6, 3, 0.1, glow(0xffe8b0, 1), cx, SLAB + 1.5, cz + 3.05);
    placeSign('🎬 CINEMA', 11, 2.4, cx, SLAB + 6.8, cz + 3.15, 0, '#ffd166', '#3d405b');
    for (let i = 0; i < 22; i++) {
      const m = new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc23d, emissiveIntensity: 1 });
      const x = cx - 5.6 + (i % 11) * 1.12, y = i < 11 ? SLAB + 8.15 : SLAB + 5.45;
      const b = sphere(0.14, m, x, y, cz + 3.25); b.castShadow = false; marqueeBulbs.push(b);
    }
    for (const x of [-6, -3, 3, 6]) box(1.6, 2.2, 0.1, mat(0xff8fab), cx + x, SLAB + 1.6, cz + 3.06);
  }

  /* (-30,30) Music shack + houses */
  {
    const cx = -30, cz = 30;
    house(-36, 25, 4.5, 4, 0xfff1dc, 0xc8553d);
    house(-36, 33, 4.5, 4, 0xe1f0ff, 0x5aa9e6);
    house(-29, 36, 4, 4, 0xfdf0c4, 0x7aa95c);
    box(7, 4, 6, mat(0x6b4a7a), cx + 4, SLAB + 2, cz - 2);
    box(7.6, 0.4, 6.6, mat(0x3c2a46), cx + 4, SLAB + 4.2, cz - 2);
    placeSign('🎸 Music Shack', 5.5, 1.2, cx + 7.56, SLAB + 3, cz - 2, Math.PI / 2, '#ffd166', '#3c2a46');
    box(0.1, 2, 3, glow(0xd6a8ff, 1), cx + 7.55, SLAB + 1.3, cz - 2);
    tree(cx - 2, cz - 7); tree(cx + 6, cz + 6); tree(cx - 7, cz - 1, 0.8);
  }

  /* (0,30) Night market */
  const stringLights = [];
  {
    const cx = 0, cz = 30;
    const canopy = [0xe64b4b, 0xffd166, 0x06d6a0, 0x5aa9e6, 0xff8fab, 0x9b8cf2];
    let k = 0;
    for (const z of [-4, 3]) for (const x of [-6, 0, 6]) {
      const g = group(cx + x, SLAB, cz + z);
      for (const sx of [-1.6, 1.6]) for (const sz of [-1.2, 1.2]) cyl(0.07, 0.07, 2.6, poleMat, sx, 1.3, sz, g, 6);
      box(3.6, 0.9, 1.2, mat(0xb07a4a), 0, 0.45, 0.6, g);
      box(3.8, 0.2, 3, mat(canopy[k++ % canopy.length]), 0, 2.7, 0, g);
      for (let i = 0; i < 4; i++) sphere(0.22, mat(pick([0xffa94d, 0xff6b6b, 0x8ce99a, 0xffe066])), -1.2 + i * 0.8, 1.05, 0.6, g);
    }
    for (const z of [-0.5, 6.8]) for (let i = 0; i < 14; i++) {
      const m = new THREE.MeshStandardMaterial({ color: pick([0xffd166, 0xff8fab, 0x8ce99a, 0x9fd8ff]), emissive: 0xffc23d, emissiveIntensity: 0 });
      nightMats.push([m, 2]);
      const b = sphere(0.13, m, cx - 8.5 + i * 1.3, SLAB + 3.3 - Math.sin(i / 13 * Math.PI) * 0.4, cz + z); b.castShadow = false;
      stringLights.push(b);
    }
    for (const x of [-9, 9]) cyl(0.1, 0.1, 4, poleMat, cx + x, SLAB + 2, cz + 8, scene, 6);
    placeSign('🏮 Night Market', 9, 1.5, cx, SLAB + 4.2, cz + 8.05, 0, '#e64b4b', '#fff6e6');
  }

  /* (30,30) Amusement park */
  let wheel, cabins = [], carousel, horses = [], dropRing;
  {
    const cx = 30, cz = 30;
    lawn(cx, cz);
    // entrance arch on the east side
    for (const z of [-3, 3]) cyl(0.3, 0.3, 5, mat(0xff8fab), cx + 10.6, SLAB + 2.5, cz + z, scene, 10);
    placeSign('🎡 FUNLAND', 7, 1.6, cx + 10.65, SLAB + 5.2, cz, Math.PI / 2, '#ff8fab', '#ffffff');

    // Ferris wheel
    const fw = group(cx - 1, SLAB, cz - 5);
    const steel = mat(0xffffff, { metalness: 0.3, roughness: 0.4 });
    for (const z of [-1.3, 1.3]) for (const sx of [-1, 1]) {
      // legs run from the ground (x = ±2.6) up to the hub at y = 11
      const leg = box(0.3, Math.hypot(2.6, 11), 0.3, steel, sx * 1.3, 5.5, z, fw);
      leg.rotation.z = sx * Math.atan2(2.6, 11);
    }
    wheel = group(0, 11, 0, 0, fw);
    const rimMat = glow(0xff8fab, 1.8);
    for (const z of [-0.7, 0.7]) add(new THREE.Mesh(new THREE.TorusGeometry(8, 0.16, 8, 64), rimMat), 0, 0, z, wheel);
    cyl(0.6, 0.6, 2.2, steel, 0, 0, 0, wheel, 12).rotation.x = Math.PI / 2;
    const cabinColors = [0xe64b4b, 0xffd166, 0x06d6a0, 0x5aa9e6, 0x9b8cf2, 0xff8fab];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const sp = box(0.12, 8, 0.12, steel, Math.cos(a) * 4, Math.sin(a) * 4, 0, wheel);
      sp.rotation.z = a - Math.PI / 2;
      const cab = group(Math.cos(a) * 8, Math.sin(a) * 8, 0, 0, wheel);
      box(1.3, 1.1, 1.1, mat(cabinColors[i % 6]), 0, -0.8, 0, cab);
      box(1.4, 0.15, 1.2, mat(0xffffff), 0, -0.2, 0, cab);
      cabins.push(cab);
    }

    // carousel
    carousel = group(cx - 5, SLAB, cz + 4);
    cyl(3.6, 3.8, 0.4, mat(0xffd166), 0, 0.2, 0, carousel, 24);
    cyl(0.4, 0.4, 3.6, mat(0xffffff), 0, 2, 0, carousel, 12);
    add(new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.6, 16), mat(0xe64b4b)), 0, 4.4, 0, carousel);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      cyl(0.05, 0.05, 3.4, mat(0xffd166, { metalness: 0.5 }), Math.cos(a) * 2.8, 2, Math.sin(a) * 2.8, carousel, 6);
      const h = group(Math.cos(a) * 2.8, 1.4, Math.sin(a) * 2.8, -a, carousel);
      box(1.2, 0.5, 0.35, mat(pick([0xffffff, 0xf4a7c0, 0xa8d8ff, 0xffe08a])), 0, 0, 0, h);
      box(0.3, 0.5, 0.3, mat(0xffffff), 0.6, 0.35, 0, h);
      horses.push({ g: h, phase: i });
    }

    // drop tower
    cyl(0.5, 0.6, 18, mat(0x5aa9e6), cx + 6, SLAB + 9, cz + 5, scene, 12);
    cyl(1.2, 1.2, 0.6, mat(0xffd166), cx + 6, SLAB + 18.2, cz + 5, scene, 12);
    dropRing = cyl(1.6, 1.6, 0.8, mat(0xe64b4b), cx + 6, SLAB + 3, cz + 5, scene, 16);

    for (const [x, z] of [[-8, 8], [8, -8], [3, 9], [-8, -1]]) tree(cx + x, cz + z, 0.9);
    for (let i = 0; i < 6; i++) {               // flags
      cyl(0.04, 0.04, 2.4, poleMat, cx - 8 + i * 3, SLAB + 1.2, cz + 9.5, scene, 4);
      box(0.8, 0.5, 0.05, mat(pick(cabinColors)), cx - 7.6 + i * 3, SLAB + 2.1, cz + 9.5);
    }
  }

  /* ---------- traffic lights ---------- */
  const LIGHT_COL = { r: 0xff4d4d, y: 0xffc53d, g: 0x3ddc84 };
  const lightMats = { H: {}, V: {} };
  for (const ax of ['H', 'V']) for (const k of ['r', 'y', 'g'])
    lightMats[ax][k] = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: LIGHT_COL[k], emissiveIntensity: 0 });
  function trafficPole(x, z) {
    cyl(0.1, 0.12, 4.2, poleMat, x, SLAB + 2.1, z, scene, 6);
    ['H', 'V'].forEach((ax, n) => {
      const g = group(x, SLAB + 3.4, z, n ? 0 : Math.PI / 2);
      box(0.5, 1.5, 0.4, mat(0x222222), 0, 0, 0, g);
      ['r', 'y', 'g'].forEach((k, i) => { const b = sphere(0.15, lightMats[ax][k], 0, 0.45 - i * 0.45, 0.22, g); b.castShadow = false; });
      const g2 = g.clone(); g2.rotation.y += Math.PI; scene.add(g2);
    });
  }
  for (const ix of ROADS) for (const iz of ROADS) { trafficPole(ix + 4.6, iz + 4.6); trafficPole(ix - 4.6, iz - 4.6); }

  // cycle: 0-6 E-W green, 6-8 yellow, 1s all red, 9-15 N-S green, 15-17 yellow, 1s all red
  const CYCLE = 18;
  function lightState(t) {
    const p = t % CYCLE;
    return {
      H: p < 6 ? 'g' : p < 8 ? 'y' : 'r',
      V: p < 9 ? 'r' : p < 15 ? 'g' : p < 17 ? 'y' : 'r',
    };
  }

  /* ---------- vehicles ---------- */
  const CAR_COLORS = [0xf26b6b, 0x5aa9e6, 0xffd166, 0x06d6a0, 0xffffff, 0x9b8cf2, 0x3d405b, 0xff8fab, 0xf4a261];
  const glass = mat(0xcfe8ff, { roughness: 0.15, metalness: 0.2 });
  const tyre = mat(0x222222);
  const headMat = glow(0xfff4c2, 3);
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xaa2222, emissive: 0xff2222, emissiveIntensity: 0.4 });
  nightMats.push([tailMat, 2]);

  function wheels(g, len, w, r = 0.38) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      cyl(r, r, 0.3, tyre, sx * len * 0.32, r, sz * w / 2, g, 12).rotation.x = Math.PI / 2;
  }
  function makeVehicle(type) {
    const g = new THREE.Group(); let len, speed;
    if (type === 'bus') {
      len = 7; speed = 6.5;
      box(len, 2.3, 2.1, mat(pick([0x5aa9e6, 0xe64b4b, 0x06d6a0])), 0, 1.55, 0, g);
      box(len * 0.92, 0.7, 2.14, glass, -0.1, 2.05, 0, g);
      box(len * 0.9, 0.08, 2.15, mat(0xffffff), 0, 1.0, 0, g);
      wheels(g, len, 2.0, 0.45);
    } else if (type === 'tuktuk') {
      len = 2.8; speed = 7;
      box(len, 0.8, 1.5, mat(pick([0x1d4ed8, 0x16a34a, 0xe64b4b])), 0, 0.75, 0, g);
      box(len * 0.95, 0.15, 1.6, mat(0xffd166), -0.1, 2.0, 0, g);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.08, 1.1, 0.08, poleMat, sx * 1.1, 1.4, sz * 0.7, g);
      cyl(0.32, 0.32, 0.25, tyre, len * 0.38, 0.32, 0, g, 10).rotation.x = Math.PI / 2;
      for (const sz of [-1, 1]) cyl(0.32, 0.32, 0.25, tyre, -len * 0.3, 0.32, sz * 0.7, g, 10).rotation.x = Math.PI / 2;
    } else {
      const taxi = type === 'taxi';
      len = 3.8; speed = rand(8, 11);
      box(len, 0.9, 1.8, mat(taxi ? pick([0xff5fa2, 0x9ad94a]) : pick(CAR_COLORS), { metalness: 0.2, roughness: 0.5 }), 0, 0.8, 0, g);
      box(len * 0.52, 0.7, 1.6, glass, -0.2, 1.55, 0, g);
      if (taxi) placeOn(g, sign('TAXI', 0.9, 0.3, '#ffd166', '#333'), 0, 2.08, 0);
      wheels(g, len, 1.8);
    }
    for (const sz of [-1, 1]) {
      box(0.08, 0.25, 0.4, headMat, len / 2, 0.85, sz * 0.55, g);
      box(0.08, 0.25, 0.35, tailMat, -len / 2, 0.85, sz * 0.6, g);
    }
    scene.add(g);
    return { g, len, maxV: speed, v: speed };
  }
  function placeOn(g, m, x, y, z) { m.position.set(x, y, z); m.rotation.y = Math.PI / 2; g.add(m); }

  const lanes = [];
  for (const axis of ['H', 'V']) for (const c of ROADS) for (const dir of [1, -1]) {
    // Thailand drives on the left
    const off = axis === 'H' ? (dir > 0 ? c - 2 : c + 2) : (dir > 0 ? c + 2 : c - 2);
    const lane = { axis, c, dir, off, cars: [] };
    const n = 3;
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      const type = r < 0.12 ? 'bus' : r < 0.3 ? 'taxi' : r < 0.42 ? 'tuktuk' : 'car';
      const car = makeVehicle(type);
      car.s = -HALF + (i + rand(0, 0.4)) * LEN / n;
      // never spawn inside an intersection (or on its stop line)
      while (ROADS.some((I) => Math.abs(car.s - I) < car.len / 2 + 5)) car.s += 2;
      car.lane = lane;
      car.g.rotation.y = axis === 'H' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
      lane.cars.push(car);
    }
    lanes.push(lane);
  }

  function updateCar(car, dt, lights) {
    const L = car.lane;
    let target = car.maxV;
    let limit = Infinity;           // how far the car may move before a stop line
    const st = lights[L.axis];
    if (st !== 'g') {
      let best = Infinity;
      for (const I of ROADS) {
        const d = (I - car.s) * L.dir - (car.len / 2 + 4.6);
        if (d > -0.3 && d < best) best = d;
      }
      // only a car already moving and too close to brake may run a yellow
      const goThroughYellow = st === 'y' && best < 2.5 && car.v > 4;
      if (best < 30 && !goThroughYellow) {
        target = Math.min(target, Math.max(0, best) * 1.4);
        limit = Math.max(0, best);
      }
    }
    for (const o of L.cars) {
      if (o === car) continue;
      const gap = (((o.s - car.s) * L.dir) % LEN + LEN) % LEN;
      const free = gap - (car.len / 2 + o.len / 2 + 1.6);
      if (free < 10) target = Math.min(target, Math.max(0, free) * 1.5);
    }
    const dv = target - car.v;
    car.v += Math.max(-14 * dt, Math.min(5 * dt, dv));
    car.v = Math.max(0, car.v);
    let step = car.v * dt;
    if (step > limit) { step = limit; car.v = 0; }   // never roll over a red stop line
    car.s += step * L.dir;
    if (car.s > HALF) car.s -= LEN;
    if (car.s < -HALF) car.s += LEN;
    if (L.axis === 'H') car.g.position.set(car.s, 0, L.off); else car.g.position.set(L.off, 0, car.s);
  }

  /* ---------- people ---------- */
  const SHIRTS = [0xe64b4b, 0x5aa9e6, 0xffd166, 0x06d6a0, 0x9b8cf2, 0xff8fab, 0xffffff, 0x3d405b, 0xf4a261];
  const SKIN = [0xf1c9a5, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const people = [];
  function makePerson() {
    const g = new THREE.Group();
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.55, 4, 8), mat(pick(SHIRTS))), 0, 0.62, 0, g);
    sphere(0.23, mat(pick(SKIN)), 0, 1.3, 0, g);
    if (Math.random() < 0.5) sphere(0.24, mat(pick([0x2b1d14, 0x5a3a22, 0x111111, 0xd9a066])), 0, 1.4, -0.04, g).scale.set(1, 0.6, 1);
    scene.add(g);
    return g;
  }
  function ringPos(cx, cz, r, p) {          // square loop around a block
    const side = 2 * r, P = side * 4;
    p = ((p % P) + P) % P;
    const k = Math.floor(p / side), u = (p % side) - r;
    if (k === 0) return [cx + u, cz - r];
    if (k === 1) return [cx + r, cz + u];
    if (k === 2) return [cx - u, cz + r];
    return [cx - r, cz - u];
  }
  for (const bx of BLOCKS) for (const bz of BLOCKS) for (let i = 0; i < 7; i++) {
    people.push({ g: makePerson(), kind: 'ring', cx: bx, cz: bz, r: 9.9 + rand(-0.4, 0.4), p: rand(0, 80), v: rand(1.2, 2.2) * (Math.random() < 0.5 ? 1 : -1), bob: rand(0, 6) });
  }
  // strollers around the fountain and inside the park
  for (let i = 0; i < 10; i++) people.push({ g: makePerson(), kind: 'circle', cx: 0, cz: 0, r: rand(4.6, 5.4), a: rand(0, 6.28), v: rand(0.2, 0.35) * (i % 2 ? 1 : -1), bob: rand(0, 6) });
  for (let i = 0; i < 12; i++) people.push({ g: makePerson(), kind: 'circle', cx: 32, cz: 31, r: rand(5.5, 8), a: rand(0, 6.28), v: rand(0.15, 0.3) * (i % 2 ? 1 : -1), bob: rand(0, 6) });
  for (let i = 0; i < 8; i++) people.push({ g: makePerson(), kind: 'line', cx: 0, cz: 30.5, x0: -8, x1: 8, p: rand(0, 32), v: rand(0.8, 1.4), bob: rand(0, 6) });

  function updatePerson(o, dt, t) {
    let x, z;
    if (o.kind === 'ring') { o.p += o.v * dt; [x, z] = ringPos(o.cx, o.cz, o.r, o.p); }
    else if (o.kind === 'circle') { o.a += o.v * dt; x = o.cx + Math.cos(o.a) * o.r; z = o.cz + Math.sin(o.a) * o.r; }
    else { o.p += o.v * dt; const q = o.p % 32; const u = q < 16 ? q : 32 - q; x = o.cx + o.x0 + u; z = o.cz + (q < 16 ? -0.3 : 0.6); }
    const px = o.g.position.x, pz = o.g.position.z;
    if (Math.abs(x - px) + Math.abs(z - pz) > 1e-4) o.g.rotation.y = Math.atan2(x - px, z - pz);
    o.g.position.set(x, SLAB + Math.abs(Math.sin(t * 7 + o.bob)) * 0.08, z);
  }

  /* ---------- the village's real avatars, strolling round the central plaza under their names ---------- */
  const avatars = new Map(); // avatar id -> its stroller
  function nameTag(name) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const x = c.getContext('2d');
    x.font = '600 52px system-ui, sans-serif';
    const w = Math.min(500, x.measureText(name).width + 48);
    x.fillStyle = '#14121fcc'; x.beginPath(); x.roundRect(256 - w / 2, 8, w, 80, 40); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 50, 460);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
    tag.scale.set(4.2, 0.8, 1); tag.position.y = 2.75; tag.renderOrder = 10;
    return tag;
  }
  function setAvatars(list) {
    const leave = (id) => { const o = avatars.get(id); o.tag.material.map.dispose(); o.tag.material.dispose(); scene.remove(o.g); people.splice(people.indexOf(o), 1); avatars.delete(id); };
    for (const id of avatars.keys()) if (!list.some((a) => a.id === id)) leave(id);
    for (const a of list) {
      const key = a.name + JSON.stringify(a.look), was = avatars.get(a.id);
      if (was?.key === key) continue;
      if (was) leave(a.id); // a new look (Claude finished building it): swap the body, keep the place in the walk
      const g = new THREE.Group(), tag = nameTag(a.name);
      const body = buildCharacter(a.look);
      body.traverse((m) => { m.castShadow = true; });
      g.add(body, tag); g.scale.setScalar(1.15); // a little bigger than the extras, so they stand out
      scene.add(g);
      const o = { g, tag, key, kind: 'circle', cx: 0, cz: 0, r: was?.r ?? rand(5.6, 6.3), a: was?.a ?? rand(0, 6.28), v: was?.v ?? rand(0.12, 0.22) * (Math.random() < 0.5 ? 1 : -1), bob: rand(0, 6) };
      avatars.set(a.id, o); people.push(o);
    }
  }

  /* ---------- sky: clouds + balloon ---------- */
  const clouds = [];
  const cloudMat = mat(0xffffff, { flatShading: true });
  for (let i = 0; i < 9; i++) {
    const c = group(rand(-140, 140), rand(80, 95), rand(-140, 140));
    for (let j = 0; j < 4; j++) {
      const m = add(new THREE.Mesh(new THREE.IcosahedronGeometry(rand(2.5, 4), 0), cloudMat), j * 4 - 6, rand(-1, 1), rand(-2, 2), c);
      m.castShadow = false;
    }
    c.userData.v = rand(1.5, 3); clouds.push(c);
  }
  const balloon = group(0, 34, 0);
  add(new THREE.Mesh(new THREE.SphereGeometry(3, 20, 16), new THREE.MeshStandardMaterial({ map: stripeTex('#ff8fab', '#ffd166') })), 0, 3.6, 0, balloon).scale.set(1, 1.2, 1);
  box(1.4, 1, 1.4, mat(0xb07a4a), 0, -0.4, 0, balloon);

  /* ---------- day / night ---------- */
  let night = 0, nightTarget = 0;
  if (startNight) night = nightTarget = 1;

  function applyNight() {
    scene.background.lerpColors(DAY_SKY, NIGHT_SKY, night);
    scene.fog.color.copy(scene.background);
    hemi.intensity = 0.95 - 0.7 * night;
    sun.intensity = 1.7 - 1.45 * night;
    sun.color.setHSL(0.1 - 0.5 * night * 0.2, 0.6 - 0.4 * night, 0.85);
    for (const [m, max] of nightMats) m.emissiveIntensity = max * night;
  }

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  let frame = 0, lastClock = '';
  let minutes = 8 * 60, simT = 0;
  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;

    night += (nightTarget - night) * Math.min(1, dt * 2);
    applyNight();

    simT += dt;                     // lights follow simulated time, so slow devices stay in sync with the cars
    const lights = lightState(simT);
    for (const ax of ['H', 'V']) for (const k of ['r', 'y', 'g']) {
      const on = lights[ax] === k;
      lightMats[ax][k].emissiveIntensity = on ? 2.2 : 0;
      lightMats[ax][k].color.setHex(on ? LIGHT_COL[k] : 0x333333);
    }
    for (const lane of lanes) for (const car of lane.cars) updateCar(car, dt, lights);
    for (const p of people) updatePerson(p, dt, t);

    wheel.rotation.z += dt * 0.22;
    for (const c of cabins) c.rotation.z = -wheel.rotation.z;
    carousel.rotation.y += dt * 0.7;
    for (const h of horses) h.g.position.y = 1.4 + Math.sin(t * 3 + h.phase) * 0.35;
    const dp = (t % 7) / 7;                                       // drop tower: slow climb, fast drop
    dropRing.position.y = SLAB + (dp < 0.8 ? 2 + dp / 0.8 * 14 : 16 - (dp - 0.8) / 0.2 * 14);
    fountainWater.scale.y = 1 + Math.sin(t * 6) * 0.08;
    for (const s of steam) {
      s.userData.t = (s.userData.t + dt * 0.35) % 1;
      const u = s.userData.t;
      s.position.set(Math.sin(u * 6 + s.id) * 0.4, 3 + u * 4, 0);
      s.scale.setScalar(0.6 + u);
      s.material.opacity = 0.7 * (1 - u);
    }
    marqueeBulbs.forEach((b, i) => { b.material.emissiveIntensity = ((Math.floor(t * 4) + i) % 3 === 0) ? 2 : 0.2; });
    stringLights.forEach((b, i) => { b.scale.setScalar(1 + 0.25 * Math.sin(t * 4 + i)); });
    for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 140) c.position.x = -140; }
    balloon.position.set(Math.cos(t * 0.05) * 55, 34 + Math.sin(t * 0.4) * 1.5, Math.sin(t * 0.05) * 55);

    minutes = (minutes + dt * 4) % 1440;
    const label = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`;
    if (label !== lastClock) { lastClock = label; onClock?.(label); }

    controls.update(dt);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  }
  applyNight();
  tick();

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  return {
    lanes, people, scene, camera, setAvatars,
    isNight: () => nightTarget === 1,
    isTour: () => controls.autoRotate,
    setNight(on) { nightTarget = on ? 1 : 0; },
    setTour(on) { controls.autoRotate = on; },
    dispose() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls.dispose();
      setAvatars([]); // their shapes and materials are shared with the rest of the page, so they must not be disposed below
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
