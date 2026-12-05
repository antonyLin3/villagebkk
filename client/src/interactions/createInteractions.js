import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { BODY } from './body.js';

// The interaction module: each person's world as a floating island, things they add, avatars that
// talk about those things and do them together, a village that grows around its hero, and a
// third-person follow camera. Built from the live village data; see InteractionsView.jsx.
// people: [{ name, color, grass, hair, skin, extravert, hobby, emoji, prop, likes, starter, shop }]
// options: { hero, canPick, savedThings: { [name]: [[type, x, z]] }, saveThings(list), status }
export function createInteractions(app, PEOPLE, { hero, canPick, savedThings = {}, saveThings, writeTalk }) {
app.innerHTML = BODY;
const cleanups = [];
const on = (target, ev, fn) => { target.addEventListener(ev, fn); cleanups.push(() => target.removeEventListener(ev, fn)); };
const $ = (sel) => app.querySelector(sel);

// ================= setup =================
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
Object.assign(labelRenderer.domElement.style, { position: 'absolute', top: '0', pointerEvents: 'none' });
app.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd9efff, 80, 160);
const VIEW = 52;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
camera.position.set(45, 42, 45);
camera.zoom = innerWidth < 600 ? 0.55 : 1;
function fitCamera() {
  const a = innerWidth / innerHeight;
  Object.assign(camera, { left: -VIEW * a / 2, right: VIEW * a / 2, top: VIEW / 2, bottom: -VIEW / 2 });
  camera.updateProjectionMatrix();
}
fitCamera();
const povCam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 300);
const povLook = new THREE.Vector3();
let activeCam = camera, camYaw = 0;
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.42; controls.minPolarAngle = Math.PI * 0.18;
controls.minZoom = 0.4; controls.maxZoom = 4;

scene.add(new THREE.HemisphereLight(0xdff1ff, 0x8a6f5a, 1.1));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.position.set(25, 45, 15); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 140 });
sun.shadow.bias = -0.0005;
scene.add(sun);

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
const glow = c => mat(c, { emissive: c, emissiveIntensity: 0.8 });
function mesh(geo, material, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function html(content, cls) { const d = document.createElement('div'); d.className = cls; d.innerHTML = content; return new CSS2DObject(d); }
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const V = (x, z) => new THREE.Vector3(x, 0, z);

// ================= things people can put in their world =================
// Every item is something to talk about AND an activity to do together.
const ITEMS = {
  oven: { label: 'brick oven', emoji: '🍞', verb: 'bake bread together', past: 'baked bread',
    ask: ['Is that a real brick oven?!', 'Something smells amazing over here.'],
    brag: ['Built it from old bricks. Took three tries!', 'It makes the best mango bread in the village.'],
    build: g => { mesh(new THREE.BoxGeometry(1.4, 0.9, 1.2), mat(0xb5533c), 0, 0.45, 0, g); mesh(new THREE.SphereGeometry(0.7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc4643f), 0, 0.9, 0, g); mesh(new THREE.BoxGeometry(0.5, 0.35, 0.05), mat(0x2b1a12), 0, 0.55, 0.61, g); mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 6), mat(0x8d8d8d), 0.35, 1.6, -0.2, g); } },
  guitar: { label: 'guitar corner', emoji: '🎶', verb: 'jam a song', past: 'jammed a song',
    ask: ['Is that a real amp? Can I try?', 'Do you play here every night?'],
    brag: ['Every sunset. The neighbors pretend to complain.', 'I wrote three songs right on this spot.'],
    build: g => { mesh(new THREE.BoxGeometry(0.8, 0.9, 0.5), mat(0x1a1a1a), -0.4, 0.45, 0, g); mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 12), mat(0x555555), -0.4, 0.5, 0.26, g).rotation.x = Math.PI / 2; mesh(new THREE.BoxGeometry(0.45, 0.6, 0.12), mat(0xc0392b), 0.45, 0.45, 0, g).rotation.z = 0.15; mesh(new THREE.BoxGeometry(0.09, 0.7, 0.06), mat(0x5d4037), 0.52, 1.05, 0, g).rotation.z = 0.15; } },
  telescope: { label: 'telescope', emoji: '✨', verb: 'stargaze', past: 'went stargazing',
    ask: ['Can you see Saturn with that?', 'Whoa, a telescope!'],
    brag: ["On clear nights you can see Jupiter's moons.", 'I found a star nobody has named yet. Probably.'],
    build: g => { for (const a of [0, 2.1, 4.2]) { const l = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 5), mat(0x444444), Math.cos(a) * 0.25, 0.55, Math.sin(a) * 0.25, g); l.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); } const t = mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.3, 10), mat(0xeeeeee), 0, 1.3, 0, g); t.rotation.z = -0.9; } },
  pond: { label: 'koi pond', emoji: '🐟', verb: 'feed the koi', past: 'fed the koi',
    ask: ['Do the fish have names?', 'This pond is so calm.'],
    brag: ['That orange one is Captain Noodle.', 'I dug it myself. One spoon at a time. Kidding.'],
    build: g => { mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.08, 14), mat(0x4fb3e8, { roughness: 0.15 }), 0, 0.04, 0, g); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; mesh(new THREE.DodecahedronGeometry(0.17), mat(0x9e9e9e), Math.cos(a) * 1.15, 0.08, Math.sin(a) * 1.15, g); } for (let i = 0; i < 3; i++) mesh(new THREE.CapsuleGeometry(0.06, 0.18, 2, 5), mat(0xff8a3d), -0.4 + i * 0.4, 0.12, (i % 2) * 0.3 - 0.15, g).rotation.z = Math.PI / 2; } },
  tree: { label: 'shade tree', emoji: '🍃', verb: 'nap under the tree', past: 'napped under the tree',
    ask: ['This tree is huge!', 'Perfect spot for a nap.'],
    brag: ['I planted it the day I moved in.', 'Best shade in the whole village.'],
    build: g => { mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.1, 6), mat(0x7a5236), 0, 0.55, 0, g); mesh(new THREE.ConeGeometry(0.95, 1.7, 7), mat(0x4f9d4a), 0, 1.7, 0, g); mesh(new THREE.ConeGeometry(0.7, 1.3, 7), mat(0x5cb85c), 0, 2.45, 0, g); } },
  flowers: { label: 'flower bed', emoji: '🌸', verb: 'pick a bouquet', past: 'picked a bouquet',
    ask: ['These flowers are gorgeous.', 'What are the purple ones called?'],
    brag: ['I water them every morning before coffee.', 'Every color here means something.'],
    build: g => { mesh(new THREE.BoxGeometry(1.6, 0.2, 1), mat(0x6d4c41), 0, 0.1, 0, g); const fc = [0xff6fa8, 0xfff06b, 0xffffff, 0xb388ff]; for (let i = 0; i < 12; i++) mesh(new THREE.SphereGeometry(0.11, 5, 4), mat(fc[i % 4]), -0.6 + (i % 4) * 0.4, 0.3, -0.3 + Math.floor(i / 4) * 0.3, g); } },
  grill: { label: 'noodle cart', emoji: '🍜', verb: 'cook spicy noodles', past: 'cooked spicy noodles',
    ask: ['How spicy are we talking?', 'Is that a real noodle cart?'],
    brag: ['Level 5 spicy. Nobody has survived level 6.', 'Secret broth recipe. Do not ask.'],
    build: g => { mesh(new THREE.BoxGeometry(1.5, 0.8, 0.8), mat(0xd84315), 0, 0.6, 0, g); for (const x of [-0.55, 0.55]) mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10), mat(0x333333), x, 0.2, 0.42, g).rotation.x = Math.PI / 2; mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.25, 10), mat(0xc0c0c0), -0.3, 1.12, 0, g); const r = mesh(new THREE.BoxGeometry(1.7, 0.08, 1), mat(0xfdd835), 0, 1.8, 0, g); for (const x of [-0.75, 0.75]) mesh(new THREE.BoxGeometry(0.06, 0.8, 0.06), mat(0x5d4037), x, 1.4, -0.35, g); } },
  kite: { label: 'kite', emoji: '🪁', verb: 'fly the kite', past: 'flew the kite',
    ask: ['A kite! Does it actually fly?', 'Can I hold the string?'],
    brag: ['Record so far: six whole seconds.', 'I painted it myself.'],
    build: g => { mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 5), mat(0x795548), 0, 0.5, 0, g); const k = new THREE.Group(); k.position.set(0.8, 2.8, 0); g.add(k); const d = mesh(new THREE.OctahedronGeometry(0.45, 0), mat(0xff4081), 0, 0, 0, k); d.scale.set(1, 1.3, 0.15); g.userData.anim = t => { k.position.y = 2.8 + Math.sin(t * 1.7) * 0.3; k.rotation.z = Math.sin(t * 2.3) * 0.3; }; } },
  easel: { label: 'easel', emoji: '🎨', verb: 'paint a picture', past: 'painted a picture',
    ask: ["What are you painting?", 'Is that a portrait of the sunset?'],
    brag: ["It's the view from here, but with more dragons.", 'I paint a new one every week.'],
    build: g => { for (const x of [-0.3, 0.3]) mesh(new THREE.BoxGeometry(0.06, 1.5, 0.06), mat(0x8d6e63), x, 0.75, 0, g).rotation.z = x * -0.4; mesh(new THREE.BoxGeometry(0.9, 0.7, 0.04), mat(0xfafafa), 0, 1.1, 0.05, g); mesh(new THREE.BoxGeometry(0.4, 0.25, 0.01), mat(0x42a5f5), -0.1, 1.15, 0.08, g); mesh(new THREE.SphereGeometry(0.08, 5, 4), mat(0xffca28), 0.2, 1.25, 0.08, g); } },
  bookshelf: { label: 'bookshelf', emoji: '📖', verb: 'swap books', past: 'swapped books',
    ask: ['Have you read all of these?', 'Any mystery novels in there?'],
    brag: ['Two hundred and twelve books. I counted.', 'Borrow anything, just bring it back.'],
    build: g => { mesh(new THREE.BoxGeometry(1.3, 1.6, 0.5), mat(0x6d4c41), 0, 0.8, 0, g); const bc = [0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa]; for (let s = 0; s < 3; s++) for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(0.15, 0.36, 0.3), mat(bc[(i + s) % 5]), -0.45 + i * 0.18, 0.3 + s * 0.5, 0.12, g); } },
  lantern: { label: 'lantern post', emoji: '🏮', verb: 'light the lanterns', past: 'lit the lanterns',
    ask: ['These lanterns are so pretty.', 'Do they glow all night?'],
    brag: ['They come on as soon as someone visits.', 'One for every friend who stopped by.'],
    build: g => { mesh(new THREE.CylinderGeometry(0.06, 0.08, 2, 6), mat(0x4e342e), 0, 1, 0, g); mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), mat(0x4e342e), 0, 1.95, 0, g); for (const x of [-0.4, 0.4]) mesh(new THREE.SphereGeometry(0.18, 8, 6), glow(0xff7043), x, 1.7, 0, g); } },
  bench: { label: 'bench', emoji: '💬', verb: 'sit and chat', past: 'sat and chatted',
    ask: ['Mind if I sit?', 'Nice spot to watch the clouds.'],
    brag: ['Everyone ends up on this bench eventually.', 'Best view in the village.'],
    build: g => { mesh(new THREE.BoxGeometry(1.6, 0.12, 0.5), mat(0x8b5e3c), 0, 0.45, 0, g); mesh(new THREE.BoxGeometry(1.6, 0.4, 0.08), mat(0x8b5e3c), 0, 0.75, -0.22, g); for (const x of [-0.65, 0.65]) mesh(new THREE.BoxGeometry(0.1, 0.45, 0.4), mat(0x5d4037), x, 0.22, 0, g); } },
};


// ================= worlds =================
const HERO = hero;
const WORLDS = { square: { title: 'Village Square', owner: null, pos: [0, 0], r: 4.5, grass: 0xd8c9a8 } };
PEOPLE.forEach((p, i) => {
  const a = i / PEOPLE.length * Math.PI * 2 - Math.PI / 2;
  WORLDS[p.name] = { title: `${p.name}'s world`, owner: p.name, pos: [Math.cos(a) * 20, Math.sin(a) * 20], r: 6.4, grass: p.grass };
});
const center = k => V(WORLDS[k].pos[0], WORLDS[k].pos[1]);
const islandTops = [];
for (const [key, w] of Object.entries(WORLDS)) {
  const g = new THREE.Group(); g.position.copy(center(key)); scene.add(g); w.group = g;
  const top = mesh(new THREE.CylinderGeometry(w.r, w.r * 0.97, 1, 12), mat(w.grass), 0, -0.5, 0, g);
  top.userData.world = key; islandTops.push(top);
  mesh(new THREE.CylinderGeometry(w.r * 0.97, w.r * 0.7, 1.4, 12), mat(0x9b7653), 0, -1.7, 0, g);
  mesh(new THREE.ConeGeometry(w.r * 0.7, w.r * 1.1, 12), mat(0x7b5b43), 0, -2.4 - w.r * 0.55, 0, g).rotation.x = Math.PI;
  const l = html(w.title, 'island-label'); l.position.set(0, -2.4, w.r + 0.4); g.add(l);
}
// ---------- each world's own building (a shop-house) ----------
const SHOPS = Object.fromEntries(PEOPLE.map(p => [p.name, p.shop]));
function signTexture(text, bg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, 504, 104, 26); x.fill();
  x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#fff'; x.font = '800 54px ui-rounded, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 256, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const roofShape = new THREE.Shape([new THREE.Vector2(-2, 0), new THREE.Vector2(2, 0), new THREE.Vector2(0, 1.4)]);
const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 2.9, bevelEnabled: false }); roofGeo.translate(0, 0, -1.45);
for (const [name, s] of Object.entries(SHOPS)) {
  const c = center(name), out = c.clone().normalize();
  const g = new THREE.Group(); g.position.copy(c).addScaledVector(out, 3.2);
  g.rotation.y = Math.atan2(-out.x, -out.z); // front faces the bridge / square
  scene.add(g);
  WORLDS[name].shop = g.position.clone(); WORLDS[name].shopGroup = g;
  mesh(new THREE.BoxGeometry(3.6, 3, 2.5), mat(s.wall), 0, 1.5, 0, g);
  mesh(new THREE.BoxGeometry(3.8, 0.12, 2.7), mat(0xffffff), 0, 1.5, 0, g); // floor trim
  mesh(roofGeo, s.glassRoof ? mat(s.roof, { transparent: true, opacity: 0.6, roughness: 0.1 }) : mat(s.roof), 0, 3, 0, g);
  if (s.chimney) mesh(new THREE.BoxGeometry(0.4, 0.9, 0.4), mat(0x8d6e63), 1.1, 3.8, -0.5, g);
  mesh(new THREE.BoxGeometry(0.8, 1.25, 0.06), mat(0x5a3a26), -0.9, 0.63, 1.26, g); // door
  mesh(new THREE.SphereGeometry(0.05, 6, 5), mat(0xffd54f), -0.65, 0.65, 1.31, g);
  mesh(new THREE.BoxGeometry(1.5, 0.9, 0.06), mat(0xbfe9ff, { emissive: 0x7fc8ff, emissiveIntensity: 0.35, roughness: 0.1 }), 0.75, 0.8, 1.26, g); // shop window
  for (const x of [-0.9, 0.9]) mesh(new THREE.BoxGeometry(0.7, 0.6, 0.06), mat(0xfff3c4, { emissive: 0xffd27f, emissiveIntensity: 0.45 }), x, 2.45, 1.26, g); // upstairs
  for (let i = 0; i < 8; i++) { // striped awning
    const st = mesh(new THREE.BoxGeometry(0.45, 0.06, 0.8), mat(s.stripe[i % 2]), -1.575 + i * 0.45, 1.42, 1.55, g); st.rotation.x = 0.35;
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.6), new THREE.MeshBasicMaterial({ map: signTexture(s.sign, s.signBg), transparent: true }));
  sign.position.set(0, 1.86, 1.27); g.add(sign);
  if (s.lanterns) for (const x of [-1.85, 1.85]) mesh(new THREE.SphereGeometry(0.17, 8, 6), glow(s.lanterns), x, 1.25, 1.35, g);
}
const nearShop = (world, p, r = 2.7) => WORLDS[world].shop && Math.hypot(p.x - WORLDS[world].shop.x, p.z - WORLDS[world].shop.z) < r;

// fountain in the square
{
  const g = WORLDS.square.group;
  mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.5, 12), mat(0xbfb6a8), 0, 0.25, 0, g);
  mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.1, 12), mat(0x5cc6f2, { roughness: 0.2 }), 0, 0.5, 0, g);
  mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.2, 8), mat(0xbfb6a8), 0, 0.9, 0, g);
  mesh(new THREE.SphereGeometry(0.3, 8, 6), mat(0x8fe0ff, { emissive: 0x2a9fd6, emissiveIntensity: 0.4 }), 0, 1.6, 0, g);
}
// bridges from the square to every world
for (const p of PEOPLE) {
  const a = center('square'), b = center(p.name);
  const dir = b.clone().sub(a); const dist = dir.length(); dir.normalize();
  const len = dist - WORLDS.square.r - WORLDS[p.name].r + 0.6;
  const g = new THREE.Group(); scene.add(g); WORLDS[p.name].bridge = g;
  g.position.copy(a).addScaledVector(dir, WORLDS.square.r - 0.3 + len / 2); g.position.y = -0.1;
  g.rotation.y = Math.atan2(dir.x, dir.z);
  const n = Math.round(len / 0.55);
  for (let i = 0; i < n; i++) mesh(new THREE.BoxGeometry(1.6, 0.12, 0.42), mat(0xb5835a), 0, 0, -len / 2 + (i + 0.5) * (len / n), g);
  for (const s of [-0.85, 0.85]) {
    mesh(new THREE.BoxGeometry(0.06, 0.06, len), mat(0x6b4a32), s, 0.55, 0, g);
    for (let i = 0; i <= 3; i++) mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), mat(0x6b4a32), s, 0.25, -len / 2 + i * len / 3, g);
  }
}
const clouds = [];
for (let i = 0; i < 14; i++) {
  const c = new THREE.Group();
  for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(rand(1, 2), 7, 5), mat(0xffffff, { transparent: true, opacity: 0.85 }), k * 1.4, rand(-0.3, 0.3), rand(-0.5, 0.5), c);
  c.position.set(rand(-45, 45), rand(-15, -9), rand(-45, 45)); c.userData.speed = rand(0.3, 0.8);
  scene.add(c); clouds.push(c);
}
function worldAt(p) {
  for (const [k, w] of Object.entries(WORLDS)) if (Math.hypot(p.x - w.pos[0], p.z - w.pos[1]) < w.r) return k;
  return null; // on a bridge
}

// ================= placed items =================
const placed = []; // { id, type, world, group, pos, isNewUntil, tag }
let nextId = 1;
function addItem(type, world, lx, lz, { announce = false } = {}) {
  const def = ITEMS[type];
  const g = new THREE.Group();
  g.position.copy(center(world)).add(V(lx, lz));
  g.rotation.y = Math.atan2(-lx, -lz) + Math.PI; // face outward-ish so slots in front are reachable
  def.build(g); scene.add(g);
  const it = { id: nextId++, type, world, group: g, pos: g.position.clone(), lx, lz, isNewUntil: 0, tag: null };
  placed.push(it);
  if (announce) {
    it.isNewUntil = clock.elapsedTime + 60;
    it.tag = html('NEW', 'new-tag'); it.tag.position.set(0, 2.4, 0); g.add(it.tag);
    curiosity[world] = 4; itemAttracts(it);
    const owner = PEOPLE.find(p => p.name === world);
    feed(owner.color, `🧱 <b>${world}</b> added a ${def.label} to their world.`, `Visitors might come by to ${def.verb}.`);
  }
  return it;
}
function removeItem(it) {
  scene.remove(it.group); placed.splice(placed.indexOf(it), 1);
}
function save() {
  saveThings?.(placed.filter(i => i.world === HERO).map(i => ({ type: i.type, x: +i.lx.toFixed(2), z: +i.lz.toFixed(2) })));
}

function loadWorldItems(world) {
  const mine = (savedThings[world] ?? []).filter(t => ITEMS[t.type]);
  if (mine.length) return mine.forEach(t => addItem(t.type, world, t.x, t.z));
  const p = PEOPLE.find(q => q.name === world), out = center(world).normalize(), side = V(-out.z, out.x);
  p.starter.forEach(([t], k) => { const l = out.clone().multiplyScalar(-0.6).addScaledVector(side, k ? 2.8 : -2.8); addItem(t, world, l.x, l.z); });
}
const curiosity = Object.fromEntries(Object.keys(WORLDS).map(k => [k, 0]));
const itemsIn = w => placed.filter(i => i.world === w);
function slotsFor(it) {
  // two spots in front of the item, kept inside the island
  const c = center(it.world);
  const out = it.pos.clone().sub(c); if (out.lengthSq() < 0.01) out.set(0, 0, 1);
  out.normalize();
  const side = new THREE.Vector3(-out.z, 0, out.x);
  const base = it.pos.clone().addScaledVector(out.clone().negate(), 1.5); // toward island center = in front
  return [base.clone().addScaledVector(side, 0.8), base.clone().addScaledVector(side, -0.8)].map(s => {
    const d = s.clone().sub(c); const max = WORLDS[it.world].r - 0.6;
    if (d.length() > max) d.setLength(max);
    return c.clone().add(d);
  });
}

// ================= avatars =================
const skin = [0xf1c7a1, 0xd9a47a, 0xc68863, 0xf6d5b8, 0xa86b45, 0xe8b996];
function makeProp(type) {
  const g = new THREE.Group();
  switch (type) {
    case 'loaf': mesh(new THREE.CapsuleGeometry(0.09, 0.2, 2, 6), mat(0xd9984a), 0, 0, 0, g).rotation.z = Math.PI / 2; break;
    case 'guitar': mesh(new THREE.BoxGeometry(0.22, 0.28, 0.06), mat(0xc0392b), 0, 0, 0, g); mesh(new THREE.BoxGeometry(0.05, 0.35, 0.04), mat(0x5d4037), 0, 0.3, 0, g); break;
    case 'pot': mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 8), mat(0xb5651d), 0, 0, 0, g); mesh(new THREE.SphereGeometry(0.1, 6, 5), mat(0x43a047), 0, 0.12, 0, g); break;
    case 'bowl': mesh(new THREE.SphereGeometry(0.13, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xffffff), 0, 0.05, 0, g); break;
    case 'camera': mesh(new THREE.BoxGeometry(0.2, 0.13, 0.1), mat(0x222222), 0, 0, 0, g); break;
    case 'book': mesh(new THREE.BoxGeometry(0.18, 0.24, 0.05), mat(0x1565c0), 0, 0, 0, g); break;
  }
  return g;
}
const avatars = [], clickables = [];
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1b1b1b, side: THREE.BackSide });
function outline(m, s = 1.09) { const o = new THREE.Mesh(m.geometry, outlineMat); o.scale.setScalar(s); m.add(o); }
PEOPLE.forEach((p, i) => {
  const g = new THREE.Group(); scene.add(g);
  const body = new THREE.Group(); g.add(body);
  const c = new THREE.Color(p.color);
  const torso = mesh(new THREE.CapsuleGeometry(0.28, 0.35, 3, 8), mat(c), 0, 0.55, 0, body);
  for (const x of [-0.12, 0.12]) mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 6), mat(0x37474f), x, 0.15, 0, body);
  const head = mesh(new THREE.SphereGeometry(0.42, 12, 10), mat(p.skin), 0, 1.25, 0, body);
  const hair = mesh(new THREE.SphereGeometry(0.44, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(p.hair), 0, 1.3, -0.03, body);
  for (const x of [-0.14, 0.14]) mesh(new THREE.SphereGeometry(0.05, 6, 5), mat(0x1b1b1b), x, 1.25, 0.39, body);
  const prop = makeProp(p.prop); prop.position.set(0.36, 0.55, 0.12); body.add(prop);
  outline(torso, 1.12); outline(head); outline(hair, 1.06);
  g.scale.setScalar(p.name === HERO ? 1.7 : 1.35);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 20), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
  const tag = document.createElement('div'); tag.className = 'label';
  tag.innerHTML = `<span class="bubble"></span><span class="emote">${p.emoji}</span><span class="name${p.name === HERO ? ' hero' : ''}" style="--c:${p.color}">${p.name === HERO ? '⭐ ' + p.name + ' (you)' : p.name}</span>`;
  const tagObj = new CSS2DObject(tag); tagObj.position.set(0, 1.95, 0); g.add(tagObj);
  g.position.copy(center(p.name)).add(V(rand(-1.5, 1.5), rand(1, 2.5)));
  const a = { ...p, group: g, body, head, bubble: tag.querySelector('.bubble'), emoteEl: tag.querySelector('.emote'),
    world: p.name, path: [], state: 'idle', idleUntil: rand(0.5, 3), speed: 1.5 + p.extravert * 1.2, bobPhase: rand(0, 6), seen: new Set() };
  [torso, head, hair].forEach(m => { m.userData.avatar = a; clickables.push(m); });
  avatars.push(a);
});
const byName = n => avatars.find(a => a.name === n);

// ================= the village grows around the hero =================
// Only the hero exists at first. What the hero adds, and the friends they make, attract people with similar interests.
// Everyone who registered lives in the village (the server's rule), so every world is open from the start.
const open = new Set(['square', ...PEOPLE.map(p => p.name)]);
const isOpen = w => open.has(w);
const shared = (p, q) => p.likes.filter(l => q.likes.includes(l));
const pull = {}; // candidate -> { score, reason }
const risers = [];
function setWorldVisible(name, v) {
  for (const o of [WORLDS[name].group, WORLDS[name].shopGroup, WORLDS[name].bridge]) if (o) o.visible = v;
  const av = byName(name); if (av) av.group.visible = v;
}

function attract(name, amount, reason) {
  const c = pull[name]; if (!c || isOpen(name)) return;
  c.score += amount; if (reason && amount > c.best) { c.reason = reason; c.best = amount; }
}
function itemAttracts(it) {
  if (it.world !== HERO) return;
  for (const p of PEOPLE) if (pull[p.name] && p.likes.includes(it.type)) attract(p.name, 1.2, `${HERO}'s ${ITEMS[it.type].label}`);
}
function friendshipAttracts(a, b, label) {
  // people who share interests with either friend hear about the village
  for (const p of PEOPLE) if (pull[p.name]) {
    const n = new Set([...shared(p, a), ...shared(p, b)]).size;
    if (n) attract(p.name, label ? 1.1 * n : 0.35 * n, label ? `${a.name} & ${b.name} becoming ${label}` : `stories about ${a.name} & ${b.name}`);
  }
}
let lastArrival = 0;
function checkArrivals(now) {
  if (true) { nextText.textContent = `🏘️ ${PEOPLE.length} people live here`; nextBar.style.width = '100%'; return; }
  const cands = Object.entries(pull).filter(([n]) => !isOpen(n));
  if (!cands.length) { nextText.textContent = '🏘️ Everyone has moved in!'; nextBar.style.width = '100%'; return; }
  // a slow trickle so the village never stalls: people who share anything with a resident get curious
  for (const [n, c] of cands) {
    const p = PEOPLE.find(q => q.name === n);
    if ([...open].some(w => w !== 'square' && shared(p, PEOPLE.find(q => q.name === w)).length)) c.score += 0.06 * (dtLast || 0.016);
  }
  const [name, top] = cands.sort((x, y) => y[1].score - x[1].score)[0];
  const p = PEOPLE.find(q => q.name === name);
  nextText.textContent = `✨ Someone into ${p.hobby} is curious…`;
  nextBar.style.width = `${Math.min(100, top.score * 100)}%`;
  if ((top.score >= 1 || open.size === 2) && now - lastArrival > 8 && now > 4) arriveNewcomer(name, now);
}
function arriveNewcomer(name, now) {
  lastArrival = now; open.add(name);
  const p = PEOPLE.find(q => q.name === name), reason = pull[name].reason || `${HERO}'s world`;
  setWorldVisible(name, true);
  byName(name).group.visible = false; // walks in once the island has risen
  for (const o of [WORLDS[name].group, WORLDS[name].shopGroup, WORLDS[name].bridge]) risers.push({ o, y: o.position.y, t0: now });
  setTimeout(() => {
    loadWorldItems(name);
    const a = byName(name); a.group.visible = true;
    a.group.position.copy(center(name)); a.world = name;
    a.path = route(name, HERO); a.targetWorld = HERO; a.after = null; a.state = 'walk'; a.emoteEl.textContent = '👋';
    say(a, pick([`Hi neighbor! I heard about ${reason}.`, `Hello! ${reason}, huh? I had to see it.`]), clock.elapsedTime, 3);
  }, 1700);
  feed(p.color, `🌟 <b>${name}</b> moved into the village!`, `Into ${p.hobby}. Drawn in by ${reason}.`);
  const residents = open.size - 1;
  const phone = innerWidth < 600;
  if (!follow && !building) focusOn(V(0, 0), Math.max(phone ? 0.5 : 1, (phone ? 1.0 : 1.7) - residents * (phone ? 0.1 : 0.15)));
}
function updateRisers(now) {
  for (let i = risers.length - 1; i >= 0; i--) {
    const r = risers[i], k = Math.min(1, (now - r.t0) / 1.6), e = 1 - Math.pow(1 - k, 3);
    r.o.position.y = r.y - (1 - e) * 14;
    if (k >= 1) risers.splice(i, 1);
  }
}

// ================= relationships & dialogue =================
const rel = new Map();
const relOf = (a, b) => { const k = [a.name, b.name].sort().join('|'); if (!rel.has(k)) rel.set(k, { k, warmth: 0, met: 0, memories: [], line: null, cooldownUntil: 0 }); return rel.get(k); };
const stage = w => w >= 6 ? 'friends' : w >= 3 ? 'acquaintances' : w >= 1 ? 'familiar faces' : 'strangers';

// In the real app, Claude writes these beats as JSON (one call per encounter).
// Templates stand in here so the sample runs offline.
function buildConversation(a, b, r, item) {
  const def = ITEMS[item.type];
  const owner = WORLDS[item.world].owner;
  const lines = [];
  if (r.met === 0) {
    lines.push([a, pick([`Hi! I'm ${a.name}.`, `Oh hey, I don't think we've met. I'm ${a.name}!`])]);
    lines.push([b, b.extravert > 0.5 ? `${b.name}! I'm really into ${b.hobby}.` : `…hi. ${b.name}. I mostly do ${b.hobby}.`]);
  } else {
    const mem = r.memories.length ? pick(r.memories) : null;
    lines.push([a, mem ? `${b.name}! Remember when we ${mem}?` : `${b.name}! Good to see you again.`]);
    lines.push([b, pick(['Ha, how could I forget 😂', 'Still thinking about it.', 'Best afternoon this week.'])]);
  }
  // talk about the thing in this world
  if (owner === b.name) {
    lines.push([a, pick(def.ask)]);
    lines.push([b, pick(def.brag)]);
  } else if (owner === a.name) {
    lines.push([a, `Have you seen my ${def.label}? ${pick(def.brag)}`]);
    lines.push([b, pick(['Okay, that is very cool.', 'Wait, I love this.', 'You made this?!'])]);
  } else if (owner) {
    lines.push([a, `${owner} put a ${def.label} here. ${pick(def.ask)}`]);
    lines.push([b, pick([`${owner} has great taste.`, "I've been wanting to try it!", 'Only one way to find out.'])]);
  }
  const fan = b.likes.includes(item.type) && !a.likes.includes(item.type) ? b : a;
  const other = fan === a ? b : a;
  lines.push([fan, `Want to ${def.verb}?`]);
  lines.push([other, other.extravert > 0.5 ? pick(["Yes! Let's go!", 'Obviously.', "I'm in!"]) : pick(['Okay 🙂', 'Sure, why not.', 'Only if you show me how.'])]);
  return lines;
}

// ================= feed =================
const itemsEl = $('#items');
function feed(color, h, sub) {
  const d = document.createElement('div'); d.className = 'item';
  d.innerHTML = `<span class="dot" style="background:${color}"></span><div>${h}${sub ? `<small>${sub}</small>` : ''}</div>`;
  itemsEl.prepend(d);
  while (itemsEl.children.length > 5) itemsEl.lastChild.remove();
}

// ================= behaviour =================
const tmp = new THREE.Vector3();
function say(a, text, now, dur = 2.2) { a.bubble.textContent = text; a.bubble.classList.add('show'); a.hushAt = now + dur; }
function hush(a) { a.bubble.classList.remove('show'); a.hushAt = 0; }
function floatEmoji(pos, emoji) {
  const f = html(emoji, 'float'); f.position.copy(pos).add(V(rand(-0.5, 0.5), rand(-0.3, 0.3))); f.position.y = 1.8;
  scene.add(f); setTimeout(() => scene.remove(f), 1600);
}
function route(from, to) {
  const path = [];
  if (from !== to) {
    path.push(center(from));
    if (from !== 'square') path.push(center('square').add(V(rand(-1.5, 1.5), rand(-1.5, 1.5))));
    if (to !== 'square') path.push(center(to));
  }
  let spot = center(to);
  for (let i = 0; i < 20; i++) {
    const ang = rand(0, Math.PI * 2), d = rand(1.2, WORLDS[to].r - 1);
    const p = center(to).add(V(Math.cos(ang) * d, Math.sin(ang) * d));
    if (!nearShop(to, p)) { spot = p; break; }
  }
  path.push(spot);
  return path;
}
// Where an avatar goes next comes from who they are: their hobbies pull them to matching things and
// to shops whose owners love the same stuff, and outgoing people visit while quiet ones stay home.
function shopFront(w) {
  const c = center(w), d = WORLDS[w].shop.clone().setY(0).sub(c);
  return c.add(d.setLength(Math.max(0, d.length() - 2.2)));
}
function placesFor(a, now) {
  const out = [];
  for (const it of placed) {
    if (!isOpen(it.world) || it.world === 'square' && it.type === 'bench') continue;
    const love = a.likes.indexOf(it.type);
    if (love < 0) continue;
    const away = it.world !== a.name;
    out.push({ item: it, why: love, w: (3 - love) * (away ? 0.6 + a.extravert * 1.4 : 0.5) + (it.isNewUntil > now ? 1.5 : 0) + curiosity[it.world] });
  }
  for (const k of Object.keys(WORLDS)) {
    if (k === a.name || k === 'square' || !isOpen(k) || !WORLDS[k].shop) continue;
    const n = shared(a, PEOPLE.find(q => q.name === k)).length;
    if (n) out.push({ shop: k, w: n * (0.5 + a.extravert) });
  }
  out.push({ home: true, w: 0.6 + (1 - a.extravert) * 2.5 });
  return out;
}
// The server moves avatars between worlds every 20 seconds (friends' worlds and home pull harder);
// this holds where each one is now. Here they walk there, then pick what to do from their own hobbies.
const assigned = {};
function decide(a, now) {
  const want = assigned[a.name];
  if (want && want !== a.world) {
    a.path = route(a.world, want); a.targetWorld = want; a.after = null; a.state = 'walk';
    a.emoteEl.textContent = '🚶';
    a.goal = want === a.name ? '🏠 heading home' : `🚶 visiting ${want}'s world`;
    return;
  }
  const options = placesFor(a, now).filter(o => !want || o.home || (o.item ? o.item.world === want : o.shop === want));
  let roll = Math.random() * options.reduce((s, o) => s + o.w, 0), choice = options.at(-1);
  for (const o of options) { roll -= o.w; if (roll <= 0) { choice = o; break; } }
  if (choice.item) {
    const it = choice.item;
    a.path = [...route(a.world, it.world).slice(0, -1), pick(slotsFor(it))];
    a.targetWorld = it.world; a.after = { solo: it }; a.state = 'walk';
    a.emoteEl.textContent = it.world === a.world ? ITEMS[it.type].emoji : '🚶';
    a.goal = `${ITEMS[it.type].emoji} off to ${it.world === a.name ? 'their own' : it.world === 'square' ? 'the square\'s' : it.world + "'s"} ${ITEMS[it.type].label} (loves ${a.hobby})`;
  } else if (choice.shop) {
    const k = choice.shop;
    a.path = [...route(a.world, k).slice(0, -1), shopFront(k)];
    a.targetWorld = k; a.after = { shop: k }; a.state = 'walk'; a.emoteEl.textContent = '🛍️';
    a.goal = `🛍️ visiting ${WORLDS[k].shopName || k + "'s shop"}: they both like ${shared(a, PEOPLE.find(q => q.name === k)).map(t => ITEMS[t].label).join(', ')}`;
  } else {
    const stay = want || a.name; // 'home' means wandering wherever the server has them right now
    a.path = route(a.world, stay); a.targetWorld = stay; a.after = null; a.state = 'walk';
    a.emoteEl.textContent = stay === a.name ? (a.world === a.name ? a.emoji : '🏠') : '👀';
    a.goal = stay === a.name ? (a.world === a.name ? `${a.emoji} pottering around at home` : '🏠 heading home') : `👀 looking around ${stay}'s world`;
  }
}
// When someone visits a world, its owner comes over to say hi if they're home and free.
function callHost(visitor, world, spot) {
  const host = byName(world);
  if (!host || host === visitor || host.world !== world || !['idle', 'solo'].includes(host.state) || !host.group.visible) return;
  host.path = [spot.clone().add(V(rand(-0.6, 0.6), rand(-0.6, 0.6)))]; host.targetWorld = world; host.after = null; host.state = 'walk';
  host.emoteEl.textContent = '👋'; host.goal = `👋 going to greet ${visitor.name}`;
}
function arrive(a, now) {
  a.world = a.targetWorld;
  // notice new things in someone else's world
  const fresh = itemsIn(a.world).find(i => i.isNewUntil > now && !a.seen.has(i.id) && i.world !== a.name);
  itemsIn(a.world).forEach(i => a.seen.add(i.id));
  if (fresh) { a.emoteEl.textContent = '❗'; say(a, `Ooh, ${fresh.world} added a ${ITEMS[fresh.type].label}!`, now); }
  if (a.after?.shop) {
    const k = a.after.shop;
    a.state = 'solo'; a.soloItem = null; a.soloUntil = now + 3; a.nextFloat = now + 99;
    a.emoteEl.textContent = '🛍️'; face(a, WORLDS[k].shop);
    say(a, pick([`So this is ${k}'s place!`, `Ooh, ${k}'s shop.`, `I had to see ${k}'s place.`]), now);
    callHost(a, k, a.group.position);
  } else if (a.after?.solo) {
    a.state = 'solo'; a.soloItem = a.after.solo; a.soloUntil = now + 3.5; a.nextFloat = now;
    a.emoteEl.textContent = ITEMS[a.soloItem.type].emoji; face(a, a.soloItem.pos);
    if (a.soloItem.world !== a.name) callHost(a, a.soloItem.world, a.group.position);
  } else {
    a.state = 'idle'; a.idleUntil = now + rand(2, 5);
    if (!fresh) a.emoteEl.textContent = a.world === a.name ? a.emoji : pick(['👀', '✨', a.emoji]);
  }
  a.after = null;
}
function face(a, p) { a.group.rotation.y = Math.atan2(p.x - a.group.position.x, p.z - a.group.position.z); }

function chooseItem(a, b, world, now) {
  const here = itemsIn(world);
  if (!here.length) return null;
  let best = null, bestScore = -1;
  for (const it of here) {
    const s = (a.likes.includes(it.type) ? 2 : 0) + (b.likes.includes(it.type) ? 2 : 0) + (it.isNewUntil > now ? 3 : 0) + Math.random() * 1.5;
    if (s > bestScore) { bestScore = s; best = it; }
  }
  return best;
}
function startConvo(a, b, item, now) {
  const r = relOf(a, b);
  const convo = { a, b, r, item, lines: null, i: 0, next: now, phase: 'talk', world: item.world, waitUntil: now + 9 };
  // The server writes the lines from both people's registration; templates cover a slow or missing answer.
  const host = item.world === 'square' ? null : WORLDS[item.world].owner;
  if (writeTalk) {
    writeTalk({ a: a.name, b: b.name, host, thing: item.type, timesMet: r.met, memories: r.memories })
      .then(out => {
        if (convo.lines || !out?.lines?.length) return;
        convo.lines = out.lines.map(l => [l.speaker === a.name ? a : b, l.line]);
        convo.did = out.did; convo.headline = out.headline;
      })
      .catch(() => {});
  } else convo.lines = buildConversation(a, b, r, item);
  for (const x of [a, b]) { x.state = 'talk'; x.convo = convo; x.path = []; x.emoteEl.textContent = '💬'; hush(x); }
  const dir = b.group.position.clone().sub(a.group.position); dir.y = 0;
  if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
  dir.normalize();
  b.group.position.copy(a.group.position).addScaledVector(dir, 1.5);
  face(a, b.group.position); face(b, a.group.position);
}
function stepConvo(c, now) {
  const { a, b } = c;
  if (c.phase === 'talk') {
    if (now < c.next) return;
    if (!c.lines) {
      if (now < c.waitUntil) { a.emoteEl.textContent = b.emoteEl.textContent = now % 1 < 0.5 ? '💬' : '💭'; return; }
      c.lines = buildConversation(a, b, c.r, c.item);
    }
    hush(a); hush(b);
    if (c.i < c.lines.length) {
      const [who, text] = c.lines[c.i++];
      say(who, text, now, 99);
      c.next = now + 1.2 + text.length * 0.035;
      return;
    }
    // walk over to the item together
    c.phase = 'goto';
    const slots = slotsFor(c.item);
    [a, b].forEach((x, k) => { x.state = 'goto'; x.ready = false; x.path = [slots[k]]; x.emoteEl.textContent = ITEMS[c.item.type].emoji; });
  } else if (c.phase === 'goto') {
    if (a.ready && b.ready) {
      c.phase = 'act'; c.until = now + 5; c.nextFloat = now;
      for (const x of [a, b]) { x.state = 'act'; face(x, c.item.pos); }
    }
  } else if (c.phase === 'act') {
    if (now > c.nextFloat) { floatEmoji(c.item.pos, ITEMS[c.item.type].emoji); c.nextFloat = now + 0.6; }
    if (now > c.until) finishConvo(c, now);
  }
}
function finishConvo(c, now) {
  const { a, b, r, item } = c; const def = ITEMS[item.type];
  const before = stage(r.warmth);
  const fit = 1 - Math.abs(a.extravert - b.extravert) * 0.6;
  const liked = (a.likes.includes(item.type) ? 0.7 : 0) + (b.likes.includes(item.type) ? 0.7 : 0);
  r.warmth += 1 + fit + liked; r.met++;
  const where = item.world === 'square' ? `the Village Square ${def.label}` : `${item.world}'s ${def.label}`;
  r.memories.push(`${c.did || def.past} at ${where}`); if (r.memories.length > 3) r.memories.shift();
  r.cooldownUntil = now + 25;
  if (item.isNewUntil > now) { item.isNewUntil = 0; if (item.tag) { item.group.remove(item.tag); item.tag = null; } }
  const after = stage(r.warmth);
  friendshipAttracts(a, b, after !== before ? after : null);
  if (after === 'friends' && before !== 'friends') feed(a.color, `🎉 <b>${a.name}</b> and <b>${b.name}</b> are friends now!`, `It happened while they ${def.past} at ${where}.`);
  else feed(a.color, `${def.emoji} <b>${a.name}</b> & <b>${b.name}</b> ${c.did || def.past} at ${where}.`, `“${(c.lines[3] || c.lines[Math.max(0, c.lines.length - 3)])[1]}” · ${after}`);
  for (const x of [a, b]) { x.state = 'idle'; x.convo = null; x.idleUntil = now + rand(1, 3); x.emoteEl.textContent = '😊'; hush(x); }
}

// friendship lines
function updateLines() {
  for (const r of rel.values()) {
    if (r.warmth < 3) continue;
    const [a, b] = r.k.split('|').map(byName);
    if (!r.line) {
      r.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ transparent: true }));
      scene.add(r.line);
    }
    r.line.material.color.set(r.warmth >= 6 ? 0xff4f8b : 0xffffff);
    r.line.material.opacity = Math.min(0.85, 0.25 + r.warmth * 0.07);
    const pos = r.line.geometry.attributes.position;
    pos.setXYZ(0, a.group.position.x, 2.6, a.group.position.z);
    pos.setXYZ(1, b.group.position.x, 2.6, b.group.position.z);
    pos.needsUpdate = true;
  }
}

// ================= UI: who am I, build mode, follow cam =================
const meSel = $('#me');
PEOPLE.forEach(p => meSel.add(new Option(p.name, p.name)));
if (!canPick) meSel.closest('label').hidden = true; // logged in: the hero is you
let me = HERO; meSel.value = me;
meSel.onchange = () => { localStorage.setItem('avatar-village-me', meSel.value); location.reload(); }; // spectators pick whose village to watch; logged in, the hero is you

let building = false, selected = 'tree', follow = null, camGoal = null;
const palette = $('#palette');
for (const [k, def] of [...Object.entries(ITEMS).filter(([k]) => k !== 'bench'), ['remove', { emoji: '🗑️', label: 'remove' }]]) {
  const btn = document.createElement('button');
  btn.innerHTML = `<span>${k === 'remove' ? '🗑️' : def.emoji}</span>${def.label}`;
  btn.onclick = () => { selected = k; [...palette.children].forEach(c => c.classList.toggle('sel', c === btn)); };
  if (k === selected) btn.classList.add('sel');
  palette.appendChild(btn);
}
const buildBtn = $('#buildBtn');
function updateBuildTitle() { $('#buildTitle').textContent = `Build ${me}'s world`; }
updateBuildTitle();
function focusOn(p, zoom) { follow = null; camGoal = p.clone().setY(0.5); camera.zoom = zoom; camera.updateProjectionMatrix(); }
buildBtn.onclick = () => {
  building = !building;
  app.classList.toggle('building', building);
  buildBtn.textContent = building ? '✅ Done building' : '🛠 Build my world';
  if (building) { stopFollow(); focusOn(center(me), 1.9); }
  else focusOn(V(0, 0), innerWidth < 600 ? 0.55 : 1);
};
$('#reset').onclick = () => { placed.filter(i => i.world === HERO).forEach(removeItem); loadWorldItems(HERO); save(); };
const freecamBtn = $('#freecam');
function startFollow(a) {
  const fresh = follow !== a; follow = a; camGoal = null;
  activeCam = povCam; controls.enabled = false;
  app.classList.add('following');
  $('#pov .sw').style.background = a.color;
  freecamBtn.hidden = false; freecamBtn.textContent = '← Back to map';
  if (fresh) { // snap behind them
    camYaw = a.group.rotation.y;
    const f = V(Math.sin(camYaw), Math.cos(camYaw)), p = a.group.position;
    povCam.position.copy(p).addScaledVector(f, -7.5).setY(4.8);
    povLook.copy(p).addScaledVector(f, 5).setY(1.6);
  }
}
function stopFollow() {
  follow = null; activeCam = camera; controls.enabled = true;
  app.classList.remove('following'); freecamBtn.hidden = true;
}
freecamBtn.onclick = stopFollow;
$('#myview').onclick = () => { if (building) buildBtn.click(); startFollow(byName(HERO)); };
const povTextEl = $('#povText'); let lastPov = '';
function povStatus(a) {
  const c = a.convo, other = c ? (c.a === a ? c.b : c.a) : null;
  const where = a.world === 'square' ? 'the Village Square' : a.world === a.name ? 'home' : `${a.world}'s world`;
  let doing;
  if (a.state === 'talk') doing = `chatting with ${other.name}`;
  else if (a.state === 'goto' || a.state === 'wait') doing = `going to ${ITEMS[c.item.type].verb} with ${other.name}`;
  else if (a.state === 'act') doing = `${ITEMS[c.item.type].verb.replace(/ together$/, '')} with ${other.name}`;
  else if (a.state === 'solo') doing = a.soloItem ? ITEMS[a.soloItem.type].verb.replace(/ together$/, '') : `looking around ${a.world}'s shop`;
  else if (a.state === 'walk') doing = a.goal || 'strolling around';
  else doing = 'looking around';
  return `${a.name}'s view <small>· ${doing} · at ${where}</small>`;
}

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let downAt = null;
on(renderer.domElement, 'pointerdown', e => { downAt = [e.clientX, e.clientY]; });
on(renderer.domElement, 'pointerup', e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, activeCam);
  if (building) {
    const hit = ray.intersectObjects(islandTops, false).find(h => h.object.userData.world === me);
    if (!hit) return;
    const local = hit.point.clone().sub(center(me)); local.y = 0;
    const mine = itemsIn(me);
    if (selected === 'remove') {
      const near = mine.map(i => [i, i.pos.distanceTo(V(hit.point.x, hit.point.z))]).sort((x, y) => x[1] - y[1])[0];
      if (near && near[1] < 1.5) { removeItem(near[0]); save(); }
      return;
    }
    if (local.length() > WORLDS[me].r - 1 || nearShop(me, hit.point, 2.9)) return;
    if (mine.some(i => i.pos.distanceTo(V(hit.point.x, hit.point.z)) < 1.6)) return;
    addItem(selected, me, local.x, local.z, { announce: true }); save();
    return;
  }
  const hit = ray.intersectObjects(clickables.filter(m => m.userData.avatar.group.visible), false)[0];
  if (hit) return startFollow(hit.object.userData.avatar);
  // forgiving tap for small screens: nearest character within ~50px
  let best = null, bestD = 50;
  for (const a of avatars) if (a.group.visible) {
    const sp = a.group.position.clone().setY(1.6).project(activeCam);
    const d = Math.hypot((sp.x + 1) / 2 * innerWidth - e.clientX, (1 - sp.y) / 2 * innerHeight - e.clientY);
    if (sp.z < 1 && d < bestD) { bestD = d; best = a; }
  }
  if (best) startFollow(best);
});

// ================= main loop =================
const clock = new THREE.Clock();
for (const p of PEOPLE) loadWorldItems(p.name);
itemsIn(HERO).forEach(itemAttracts);
// people who share the hero's hobbies are a little curious from the start
for (const p of PEOPLE) if (pull[p.name]) { const both = shared(p, PEOPLE.find(q => q.name === HERO)); if (both.length) attract(p.name, 0.6 * both.length, `${HERO}'s love of ${ITEMS[both[0]].label}s`); }
// a bench in the square everyone can use
addItem('bench', 'square', 2.4, 2.2); addItem('bench', 'square', -2.4, -2.2);
const nextText = $('#nextText'), nextBar = $('#nextBar');
let dtLast = 0;
feed(PEOPLE.find(p => p.name === HERO).color, `<b>${HERO}</b> arrives on an empty island in the sky.`, 'Everyone who registered lives here. Add things to your world 🛠: people who love the same stuff come to use them.');
focusOn(V(0, 0), innerWidth < 600 ? 0.5 : 0.9); // the whole village: everyone lives here from the start

const clockEl = $('#clock');
let simTime = 8 * 60;
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05), now = clock.elapsedTime; dtLast = dt;
  checkArrivals(now); updateRisers(now);
  simTime += dt * 4;
  const mins = Math.floor(simTime % 1440);
  clockEl.textContent = `Day ${Math.floor(simTime / 1440) + 1} · ${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  for (const k in curiosity) curiosity[k] = Math.max(0, curiosity[k] - dt * 0.05);

  for (const a of avatars) {
    if (!isOpen(a.name) || !a.group.visible) continue;
    if (a.hushAt && now > a.hushAt) hush(a);
    if (a.state === 'idle' && now > a.idleUntil) decide(a, now);
    if (a.state === 'solo') {
      a.body.position.y = Math.abs(Math.sin(now * 7)) * 0.08;
      if (a.soloItem && now > a.nextFloat) { floatEmoji(a.soloItem.pos, ITEMS[a.soloItem.type].emoji); a.nextFloat = now + 1; }
      if (now > a.soloUntil || (a.soloItem && !placed.includes(a.soloItem))) { a.state = 'idle'; a.idleUntil = now + rand(1, 3); a.emoteEl.textContent = a.emoji; }
      continue;
    }
    if (a.state === 'walk' || a.state === 'goto') {
      const target = a.path[0];
      if (!target) { if (a.state === 'goto') { a.ready = true; a.state = 'wait'; } else arrive(a, now); continue; }
      tmp.copy(target).sub(a.group.position); tmp.y = 0;
      const d = tmp.length();
      if (d < 0.08) {
        a.path.shift();
        if (!a.path.length) { if (a.state === 'goto') { a.ready = true; a.state = 'wait'; } else arrive(a, now); }
      } else {
        tmp.normalize();
        a.group.position.addScaledVector(tmp, Math.min(d, a.speed * dt));
        a.group.rotation.y = Math.atan2(tmp.x, tmp.z);
        a.bobPhase += dt * (8 + a.extravert * 6);
        a.body.position.y = Math.abs(Math.sin(a.bobPhase)) * (0.06 + a.extravert * 0.12); // extraverts bounce, introverts amble
        const w = worldAt(a.group.position); if (w) a.world = w;
      }
    } else if (a.state === 'act') {
      a.body.position.y = Math.abs(Math.sin(now * 9 + a.bobPhase)) * 0.18;
    } else {
      a.body.position.y = THREE.MathUtils.lerp(a.body.position.y, 0, 0.2);
      a.head.rotation.z = a.state === 'talk' ? Math.sin(now * 6 + a.bobPhase) * 0.08 : 0;
    }
  }

  // encounters: two free avatars close together in the same world
  const free = s => s === 'idle' || s === 'walk' || s === 'solo';
  for (let i = 0; i < avatars.length; i++) for (let j = i + 1; j < avatars.length; j++) {
    const a = avatars[i], b = avatars[j];
    if (!a.group.visible || !b.group.visible || !isOpen(a.name) || !isOpen(b.name)) continue;
    if (!free(a.state) || !free(b.state)) continue;
    if (a.group.position.distanceTo(b.group.position) > 1.8) continue;
    const w = worldAt(a.group.position); if (!w || w !== worldAt(b.group.position)) continue;
    const r = relOf(a, b); if (now < r.cooldownUntil) continue;
    r.cooldownUntil = now + 6;
    // the square is a crossroads: mostly waves there, real visits happen in people's worlds
    const hosting = (w === a.name || w === b.name);
    const chance = hosting ? 1 : (0.4 + (a.extravert + b.extravert) * 0.3 + Math.min(r.warmth, 6) * 0.03) * (w === 'square' ? 0.25 : 1);
    const item = chooseItem(a, b, w, now);
    if (item && Math.random() < chance) {
      const [first, second] = a.extravert >= b.extravert ? [a, b] : [b, a];
      a.world = b.world = w;
      startConvo(first, second, item, now);
    } else { a.emoteEl.textContent = '👋'; b.emoteEl.textContent = '👋'; }
  }
  const seen = new Set();
  for (const a of avatars) if (a.convo && !seen.has(a.convo)) { seen.add(a.convo); stepConvo(a.convo, now); }

  updateLines();
  for (const it of placed) it.group.userData.anim?.(now);
  for (const c of clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 50) c.position.x = -50; }

  if (follow) {
    // third-person: camera sits behind the avatar's shoulder and turns with them
    let dy = follow.group.rotation.y - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    camYaw += dy * Math.min(1, dt * 2.5);
    const f = V(Math.sin(camYaw), Math.cos(camYaw)), side = V(f.z, -f.x), p = follow.group.position;
    const want = p.clone().addScaledVector(f, -7.5).addScaledVector(side, 1.2).setY(4.8);
    povCam.position.lerp(want, Math.min(1, dt * 4));
    povLook.lerp(p.clone().addScaledVector(f, 5).setY(1.6), Math.min(1, dt * 5));
    povCam.lookAt(povLook);
    const t = povStatus(follow); if (t !== lastPov) { povTextEl.innerHTML = t; lastPov = t; }
  } else if (camGoal) {
    const delta = camGoal.clone().sub(controls.target).multiplyScalar(0.08);
    controls.target.add(delta); camera.position.add(delta);
    if (delta.lengthSq() < 1e-6) camGoal = null;
  }
  if (!follow) controls.update();
  renderer.render(scene, activeCam);
  labelRenderer.render(scene, activeCam);
  raf = requestAnimationFrame(tick);
}
let raf = 0;
tick();
on(window, 'resize', () => { renderer.setSize(innerWidth, innerHeight); labelRenderer.setSize(innerWidth, innerHeight); fitCamera(); povCam.aspect = innerWidth / innerHeight; povCam.updateProjectionMatrix(); });

return {
  // Where each avatar is, from the server: { name: world owner's name }.
  setPlaces(places) {
    const now = clock.elapsedTime;
    for (const [name, world] of Object.entries(places)) {
      if (!WORLDS[world] || assigned[name] === world) continue;
      const first = !(name in assigned);
      assigned[name] = world;
      const a = byName(name);
      if (!a) continue;
      if (first) { a.group.position.copy(center(world)).add(V(rand(-2, 2), rand(-2, 2))); a.world = world; a.path = []; a.state = 'idle'; a.idleUntil = now + rand(0.5, 2); continue; }
      if (['idle', 'solo', 'walk'].includes(a.state)) { a.state = 'idle'; a.idleUntil = now; a.path = []; }
    }
  },
  dispose() {
    cancelAnimationFrame(raf);
    cleanups.forEach(fn => fn());
    renderer.dispose();
    app.replaceChildren();
  },
};
}
