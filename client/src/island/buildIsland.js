// Builds a personal floating island in 3D from its recipe (see recipe.js), and lets a character walk on it.
// Everything is made from simple Three.js shapes: no model files to load. The same recipe always gives
// the same island, because every random choice comes from the recipe's seed.
import * as THREE from 'three'
import { buildCharacter } from '../character.js'
import { LANDMARK_LABEL } from './recipe.js'

const R = 13 // island radius; the character is about 2 units tall

/* ---------- small helpers ---------- */
function rng(seed) {
  let h = seed >>> 0 || 1
  return () => {
    h += 0x6d2b79f5
    let t = h
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const mats = new Map()
function mat(color, o = {}) {
  const key = color + JSON.stringify(o)
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...o }))
  return mats.get(key)
}
const glow = (color, intensity = 1.6) => mat(color, { emissive: color, emissiveIntensity: intensity })
function mesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material)
  m.position.set(x, y, z)
  m.castShadow = m.receiveShadow = true
  parent.add(m)
  return m
}
const box = (p, w, h, d, c, x, y, z) => mesh(p, new THREE.BoxGeometry(w, h, d), typeof c === 'object' ? c : mat(c), x, y, z)
const cyl = (p, rt, rb, h, c, x, y, z, s = 12) => mesh(p, new THREE.CylinderGeometry(rt, rb, h, s), typeof c === 'object' ? c : mat(c), x, y, z)
const cone = (p, r, h, c, x, y, z, s = 8) => mesh(p, new THREE.ConeGeometry(r, h, s), typeof c === 'object' ? c : mat(c), x, y, z)
const ball = (p, r, c, x, y, z, d = 1) => mesh(p, new THREE.IcosahedronGeometry(r, d), typeof c === 'object' ? c : mat(c), x, y, z)
const group = (p, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  p.add(g)
  return g
}
function textSprite(text, { bg = 'rgba(20,18,31,.78)', fg = '#f3ecdd', size = 1 } = {}) {
  const c = document.createElement('canvas')
  const x = c.getContext('2d')
  x.font = '600 44px system-ui, sans-serif'
  const w = Math.ceil(x.measureText(text).width) + 48
  c.width = w
  c.height = 72
  x.font = '600 44px system-ui, sans-serif'
  x.fillStyle = bg
  x.beginPath()
  x.roundRect(0, 0, w, 72, 36)
  x.fill()
  x.fillStyle = fg
  x.textBaseline = 'middle'
  x.fillText(text, 24, 38)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false }))
  s.scale.set((w / 72) * 0.7 * size, 0.7 * size, 1)
  return s
}

/* ---------- biomes ---------- */
const BIOME = {
  forest: { top: ['#6fbf5a', '#5aa64a', '#86cc5e'], dirt: '#7a5236', rock: '#8a8f99', fall: 'water', sky: { day: '#bfe3f2', sunset: '#f6b98d', night: '#1b2a4a' } },
  lava: { top: ['#3b3540', '#4a4250', '#2f2a35'], dirt: '#2a2228', rock: '#3a3238', fall: 'lava', sky: { day: '#e9a27a', sunset: '#c0607a', night: '#2a1630' } },
  pixel: { top: ['#6ccf4a', '#5bbd3c', '#7fdc5a'], dirt: '#8b5a2b', rock: '#7a7a8a', fall: 'pixelwater', voxel: true, sky: { day: '#9fd6ff', sunset: '#ff9ec4', night: '#151b3d' } },
  beach: { top: ['#f2dca0', '#ead08c', '#f7e6b5'], dirt: '#c89b5a', rock: '#a89880', fall: 'water', sky: { day: '#9fe3f5', sunset: '#ffb38a', night: '#16304a' } },
  snow: { top: ['#f4f8fc', '#e6eef7', '#ffffff'], dirt: '#9aa8b8', rock: '#8794a6', fall: 'ice', sky: { day: '#cfe6f7', sunset: '#e8b7c8', night: '#1a2440' } },
  candy: { top: ['#ffc0dc', '#ffb0d2', '#ffd3e6'], dirt: '#8a4b2f', rock: '#c98a6a', fall: 'chocolate', sky: { day: '#ffe1f0', sunset: '#ffb3c7', night: '#3a2050' } },
}

/* ---------- landmarks ---------- */
// Each builder draws into g, facing +z (towards the middle of the island once placed), within about 4 x 4 units.
const L = {
  treehouse(g) {
    cyl(g, 0.45, 0.65, 4.2, '#7a5236', 0, 2.1, -0.6)
    ball(g, 1.9, '#5aa64a', 0, 4.9, -0.6, 0)
    ball(g, 1.3, '#6fbf5a', 1.2, 4.3, -0.1, 0)
    box(g, 2.6, 0.2, 2.2, '#a0703f', 0, 3, 0.2)
    box(g, 1.6, 1.2, 1.4, '#c58a4e', 0, 3.7, 0.2)
    cone(g, 1.3, 0.8, '#b5422c', 0, 4.7, 0.2, 4).rotation.y = Math.PI / 4
    box(g, 0.5, 0.7, 0.05, glow('#ffd98a', 0.6), 0, 3.6, 0.92)
    for (let i = 0; i < 6; i++) box(g, 0.7, 0.07, 0.08, '#8a5a3b', 0.9, 0.4 + i * 0.45, 1.35)
  },
  teaHut(g) {
    box(g, 2.6, 1.8, 2, '#d9b382', 0, 0.9, -0.4)
    cone(g, 2.2, 1.1, '#4f7a4a', 0, 2.35, -0.4, 4).rotation.y = Math.PI / 4
    box(g, 2.2, 0.7, 0.6, '#8a5a3b', 0, 0.35, 1)
    ball(g, 0.28, '#f3ecdd', -0.4, 0.95, 1)
    cyl(g, 0.12, 0.12, 0.18, '#f3ecdd', 0.3, 0.8, 1)
    cyl(g, 0.12, 0.12, 0.18, '#f3ecdd', 0.65, 0.8, 1)
    ball(g, 0.18, glow('#ff8a5c', 0.8), 1.2, 1.7, 0.7)
  },
  campfire(g, anim) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      ball(g, 0.22, '#8a8f99', Math.cos(a) * 0.8, 0.12, Math.sin(a) * 0.8, 0)
    }
    for (let i = 0; i < 3; i++) cyl(g, 0.09, 0.09, 1, '#7a5236', 0, 0.15, 0).rotation.set(Math.PI / 2, (i * Math.PI) / 3, 0)
    const flames = [cone(g, 0.35, 0.9, glow('#ff7a2a', 2), 0, 0.6, 0), cone(g, 0.2, 0.6, glow('#ffd34d', 2.4), 0, 0.55, 0)]
    anim.push((t) => flames.forEach((f, i) => f.scale.set(1, 0.8 + 0.3 * Math.sin(t * 9 + i * 2), 1)))
    for (const a of [0.5, 2.6, 4.4]) cyl(g, 0.3, 0.3, 0.9, '#8a5a3b', Math.cos(a) * 1.8, 0.3, Math.sin(a) * 1.8).rotation.z = Math.PI / 2
  },
  garden(g, anim, r) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2
      box(g, 0.08, 0.6, 0.08, '#c58a4e', Math.cos(a) * 1.8, 0.3, Math.sin(a) * 1.8)
    }
    const colours = ['#ff6b9a', '#ffd34d', '#b18cff', '#ff8a5c', '#ffffff']
    for (let i = 0; i < 16; i++) {
      const x = (r() - 0.5) * 2.6, z = (r() - 0.5) * 2.6
      cyl(g, 0.03, 0.03, 0.5, '#4f9a3a', x, 0.25, z, 4)
      ball(g, 0.16, colours[i % colours.length], x, 0.55, z, 0)
    }
  },
  pond(g, anim) {
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), new THREE.MeshStandardMaterial({ color: '#4fb6e8', roughness: 0.2, transparent: true, opacity: 0.85 }))
    water.rotation.x = -Math.PI / 2
    water.position.y = 0.06
    g.add(water)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      ball(g, 0.28, '#9aa3ad', Math.cos(a) * 1.85, 0.1, Math.sin(a) * 1.85, 0)
    }
    for (const [x, z] of [[0.6, 0.3], [-0.5, -0.6]]) cyl(g, 0.3, 0.3, 0.03, '#5aa64a', x, 0.08, z)
    const fish = [box(g, 0.35, 0.08, 0.14, '#ff8a3d', 0, 0.1, 0), box(g, 0.3, 0.08, 0.12, '#ffffff', 0, 0.1, 0)]
    anim.push((t) => fish.forEach((f, i) => {
      const a = t * (0.8 + i * 0.3) + i * 3
      f.position.set(Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9)
      f.rotation.y = -a
    }))
  },
  volcano(g, anim) {
    cone(g, 2.4, 3.6, '#3a3238', 0, 1.8, -0.5, 9)
    cyl(g, 0.7, 0.7, 0.1, glow('#ff6a1a', 2.2), 0, 3.4, -0.5)
    for (const a of [0.3, 2.2]) box(g, 0.25, 2.6, 0.12, glow('#ff7a2a', 1.8), Math.cos(a) * 1.1, 1.6, -0.5 + Math.sin(a) * 1.1).rotation.z = Math.cos(a) * 0.55
    const smoke = []
    for (let i = 0; i < 5; i++) smoke.push(ball(g, 0.4, mat('#9a9096', { transparent: true, opacity: 0.6 }), 0, 3.6, -0.5, 1))
    anim.push((t) => smoke.forEach((s, i) => {
      const u = (t * 0.25 + i / 5) % 1
      s.position.set(Math.sin(u * 5 + i) * 0.4, 3.6 + u * 3, -0.5)
      s.scale.setScalar(0.6 + u * 1.4)
      s.material.opacity = 0.6 * (1 - u)
    }))
  },
  foodStall(g) {
    box(g, 2.8, 1, 1.2, '#b5422c', 0, 0.5, 0)
    for (const x of [-1.3, 1.3]) for (const z of [-0.5, 0.5]) box(g, 0.1, 2.4, 0.1, '#5a3a22', x, 1.2, z)
    box(g, 3.1, 0.15, 1.6, '#e63946', 0, 2.45, 0)
    ball(g, 0.3, '#f3ecdd', -0.5, 1.15, 0.2)
    ball(g, 0.25, '#ffd34d', 0.4, 1.12, 0.2)
    for (let i = 0; i < 4; i++) cone(g, 0.08, 0.35, '#e63946', -1.1 + i * 0.25, 2.1, 0.7, 6).rotation.x = Math.PI
    ball(g, 0.2, glow('#ff8a5c', 1), 1.2, 2.1, 0.7)
  },
  gym(g) {
    cyl(g, 0.05, 0.05, 2.2, '#9aa3ad', 0, 0.9, 0.6).rotation.z = Math.PI / 2
    for (const x of [-0.9, 0.9]) cyl(g, 0.4, 0.4, 0.12, '#2b2b33', x, 0.9, 0.6).rotation.z = Math.PI / 2
    for (const x of [-0.7, 0.7]) box(g, 0.1, 0.8, 0.1, '#2b2b33', x, 0.4, 0.6)
    box(g, 1.6, 0.18, 0.5, '#e63946', 0, 0.5, -0.4)
    box(g, 0.12, 2.6, 0.12, '#5a3a22', 1.4, 1.3, -1)
    box(g, 1, 0.12, 0.12, '#5a3a22', 1, 2.55, -1)
    cyl(g, 0.3, 0.3, 1.1, '#b5422c', 0.6, 1.6, -1)
  },
  drumStage(g, anim) {
    box(g, 3.4, 0.4, 2.6, '#8a5a3b', 0, 0.2, 0)
    const drum = group(g, 0, 1.4, -0.2)
    cyl(drum, 0.9, 0.9, 1.2, '#b5422c', 0, 0, 0, 16).rotation.x = Math.PI / 2
    for (const z of [-0.61, 0.61]) cyl(drum, 0.85, 0.85, 0.02, '#f1e3c4', 0, 0, z, 16).rotation.x = Math.PI / 2
    box(g, 0.1, 1, 0.1, '#5a3a22', -0.7, 0.9, -0.2)
    box(g, 0.1, 1, 0.1, '#5a3a22', 0.7, 0.9, -0.2)
    anim.push((t) => drum.scale.setScalar(1 + Math.max(0, Math.sin(t * 6)) * 0.04))
  },
  arcade(g, anim) {
    for (const x of [-0.8, 0.8]) {
      box(g, 1.1, 2.2, 0.9, x < 0 ? '#5a189a' : '#1d3557', x, 1.1, 0)
      const screen = box(g, 0.8, 0.6, 0.05, glow(x < 0 ? '#3ddcff' : '#ff4fb4', 1.4), x, 1.6, 0.46)
      anim.push((t) => { screen.material.emissiveIntensity = 1 + Math.sin(t * 5 + x) * 0.5 })
      box(g, 0.9, 0.12, 0.35, '#2b2b33', x, 1.05, 0.55)
    }
  },
  easel(g) {
    for (const [x, rz] of [[-0.35, -0.15], [0.35, 0.15]]) box(g, 0.08, 2.2, 0.08, '#a0703f', x, 1.05, 0).rotation.z = rz
    box(g, 0.08, 2, 0.08, '#a0703f', 0, 1, -0.4).rotation.x = -0.25
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d')
    x.fillStyle = '#fff6e6'
    x.fillRect(0, 0, 64, 64)
    for (const [col, cx, cy, r] of [['#ff6b9a', 20, 24, 12], ['#3ddcff', 42, 30, 14], ['#ffd34d', 30, 48, 10]]) {
      x.fillStyle = col
      x.beginPath()
      x.arc(cx, cy, r, 0, 7)
      x.fill()
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    mesh(g, new THREE.BoxGeometry(1.3, 1.1, 0.06), new THREE.MeshStandardMaterial({ map: t }), 0, 1.5, 0.1)
    cyl(g, 0.4, 0.4, 0.05, '#d9b382', 1, 0.6, 0.6).rotation.x = 0.3
  },
  catHouse(g, anim, r) {
    box(g, 1.6, 1.2, 1.4, '#ffb0d2', -0.6, 0.6, -0.6)
    for (const x of [-1.1, -0.1]) cone(g, 0.35, 0.6, '#ffb0d2', x, 1.5, -0.6, 4)
    cyl(g, 0.7, 0.8, 0.25, '#b18cff', 0.9, 0.12, 0.6, 16)
    const cats = []
    for (const [x, z, col] of [[0.9, 0.6, '#f4a261'], [-0.2, 0.9, '#5a5a66']]) {
      const cat = group(g, x, 0.25, z)
      ball(cat, 0.3, col, 0, 0.2, 0)
      ball(cat, 0.22, col, 0, 0.45, 0.25)
      for (const ex of [-0.12, 0.12]) cone(cat, 0.07, 0.15, col, ex, 0.65, 0.25, 4)
      box(cat, 0.06, 0.06, 0.5, col, 0, 0.3, -0.35).rotation.x = -0.6
      cats.push(cat)
    }
    anim.push((t) => cats.forEach((c, i) => { c.rotation.y = Math.sin(t * 0.8 + i * 2) * 0.6 }))
    void r
  },
  musicStage(g, anim) {
    box(g, 3.6, 0.4, 2.4, '#3c2a46', 0, 0.2, 0)
    for (const x of [-1.4, 1.4]) box(g, 0.6, 1.2, 0.5, '#2b2b33', x, 1, -0.6)
    box(g, 0.05, 1.3, 0.05, '#9aa3ad', 0, 1.05, 0.3)
    ball(g, 0.1, '#2b2b33', 0, 1.75, 0.3)
    const lights = []
    for (let i = 0; i < 7; i++) lights.push(ball(g, 0.1, glow(['#ff4fb4', '#ffd34d', '#3ddcff'][i % 3], 2), -1.5 + i * 0.5, 2.5 - Math.sin((i / 6) * Math.PI) * 0.3, -1))
    for (const x of [-1.7, 1.7]) box(g, 0.08, 2.4, 0.08, '#5a3a22', x, 1.2, -1)
    anim.push((t) => lights.forEach((l, i) => { l.material.emissiveIntensity = (Math.floor(t * 3) + i) % 3 ? 0.4 : 2.4 }))
  },
  library(g, anim, r) {
    box(g, 2.6, 2, 1.8, '#c58a4e', 0, 1, -0.6)
    cone(g, 2.1, 1, '#1d3557', 0, 2.5, -0.6, 4).rotation.y = Math.PI / 4
    box(g, 2.2, 1.6, 0.4, '#8a5a3b', 0, 0.8, 0.5)
    const colours = ['#e63946', '#3a86ff', '#ffd34d', '#2a9d8f', '#8338ec']
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++)
      box(g, 0.16, 0.38, 0.3, colours[Math.floor(r() * colours.length)], -0.85 + i * 0.21, 0.35 + row * 0.5, 0.62)
  },
  telescope(g, anim) {
    for (const a of [0, 2.1, 4.2]) box(g, 0.07, 1.4, 0.07, '#5a6270', Math.cos(a) * 0.35, 0.65, Math.sin(a) * 0.35).rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3)
    const tube = group(g, 0, 1.4, 0)
    cyl(tube, 0.16, 0.22, 1.6, '#f3ecdd', 0, 0.5, 0).rotation.x = 0
    tube.rotation.x = -0.7
    anim.push((t) => { tube.rotation.y = Math.sin(t * 0.3) * 0.6 })
    box(g, 1.4, 0.15, 0.4, '#8a5a3b', 0, 0.45, 1.2)
  },
  cafe(g) {
    box(g, 2.6, 2, 1.8, '#9c6b4a', 0, 1, -0.6)
    box(g, 2.8, 0.25, 2, '#5e3b26', 0, 2.1, -0.6)
    box(g, 2.6, 0.1, 0.9, '#06d6a0', 0, 1.7, 0.6).rotation.x = 0.35
    box(g, 1.2, 0.9, 0.05, glow('#ffdca8', 0.7), 0, 0.9, 0.31)
    const cup = group(g, 0, 2.25, -0.6)
    cyl(cup, 0.45, 0.35, 0.6, '#ffffff', 0, 0.3, 0)
    cyl(g, 0.4, 0.4, 0.05, '#f3ecdd', 1.1, 0.7, 1.2)
    cyl(g, 0.04, 0.04, 0.7, '#5a6270', 1.1, 0.35, 1.2, 4)
  },
  surfShack(g) {
    for (const x of [-1, 1]) for (const z of [-1, 0.4]) box(g, 0.15, 1.2, 0.15, '#8a5a3b', x, 0.6, z)
    box(g, 2.4, 1.4, 1.8, '#f4a261', 0, 1.9, -0.3)
    box(g, 2.8, 0.15, 2.3, '#e9c46a', 0, 2.7, -0.3)
    for (const [x, col] of [[-1.5, '#3ddcff'], [-1.9, '#ff6b9a'], [1.6, '#ffd34d']]) {
      const b = mesh(g, new THREE.CapsuleGeometry(0.22, 1.6, 4, 8), mat(col), x, 1, 0.9)
      b.scale.z = 0.25
      b.rotation.z = x < 0 ? 0.15 : -0.15
    }
  },
  bakery(g) {
    box(g, 2.6, 1.9, 1.8, '#ffc8dd', 0, 0.95, -0.6)
    box(g, 2.8, 0.25, 2, '#ff8fab', 0, 2, -0.6)
    cyl(g, 0.2, 0.2, 0.8, '#b5422c', 0.8, 2.5, -1)
    box(g, 2.2, 0.8, 0.6, '#c58a4e', 0, 0.4, 0.6)
    for (let i = 0; i < 4; i++) mesh(g, new THREE.CapsuleGeometry(0.12, 0.3, 4, 8), mat('#d9a066'), -0.75 + i * 0.5, 0.92, 0.6).rotation.z = Math.PI / 2
  },
}

/* ---------- decorations per biome ---------- */
function decor(biome, p, r, anim) {
  const g = group(p)
  const leaf = ['#5aa64a', '#6fbf5a', '#4f9a3a']
  if (biome === 'forest') {
    if (r() < 0.6) {
      cyl(g, 0.15, 0.2, 1, '#7a5236', 0, 0.5, 0, 6)
      cone(g, 1, 2.2, leaf[Math.floor(r() * 3)], 0, 2, 0)
      cone(g, 0.75, 1.6, leaf[Math.floor(r() * 3)], 0, 2.9, 0)
    } else {
      cyl(g, 0.15, 0.2, 1.2, '#7a5236', 0, 0.6, 0, 6)
      ball(g, 0.9 + r() * 0.4, leaf[Math.floor(r() * 3)], 0, 1.8, 0, 0)
    }
  } else if (biome === 'lava') {
    if (r() < 0.5) ball(g, 0.4 + r() * 0.5, '#2a2228', 0, 0.3, 0, 0)
    else {
      cyl(g, 0.1, 0.18, 1.8, '#1e1a20', 0, 0.9, 0, 5)
      box(g, 0.08, 0.8, 0.08, '#1e1a20', 0.25, 1.4, 0).rotation.z = -0.8
    }
    if (r() < 0.6) box(g, 1.2 + r(), 0.03, 0.12, glow('#ff6a1a', 1.8), 0.6, 0.02, 0.6).rotation.y = r() * 3
  } else if (biome === 'pixel') {
    if (r() < 0.6) {
      box(g, 0.5, 1.5, 0.5, '#8b5a2b', 0, 0.75, 0)
      box(g, 1.6, 1.2, 1.6, leaf[Math.floor(r() * 3)], 0, 2, 0)
      box(g, 1, 0.6, 1, leaf[Math.floor(r() * 3)], 0, 2.9, 0)
    } else {
      const coin = cyl(g, 0.35, 0.35, 0.1, glow('#ffd34d', 0.8), 0, 1.6 + r(), 0, 10)
      coin.rotation.x = Math.PI / 2
      const ph = r() * 6
      anim.push((t) => { coin.rotation.z = t * 2 + ph; coin.position.y = 1.8 + Math.sin(t * 2 + ph) * 0.2 })
    }
  } else if (biome === 'beach') {
    if (r() < 0.6) {
      let y = 0, x = 0
      for (let i = 0; i < 6; i++) { cyl(g, 0.16, 0.2, 0.6, '#a0703f', x, y + 0.3, 0, 6); y += 0.55; x += 0.08 }
      for (let i = 0; i < 5; i++) {
        const l = box(g, 1.6, 0.06, 0.4, '#4fae4a', x + Math.cos((i / 5) * 6.28) * 0.7, y, Math.sin((i / 5) * 6.28) * 0.7)
        l.rotation.y = -(i / 5) * 6.28
        l.rotation.z = -0.35
      }
    } else ball(g, 0.18, ['#ff9a8a', '#ffffff', '#ffd3a1'][Math.floor(r() * 3)], 0, 0.1, 0, 0)
  } else if (biome === 'snow') {
    if (r() < 0.65) {
      cyl(g, 0.15, 0.2, 0.9, '#7a5236', 0, 0.45, 0, 6)
      cone(g, 1, 2.2, '#3d7a5a', 0, 1.9, 0)
      cone(g, 0.6, 0.9, '#ffffff', 0, 2.65, 0)
    } else {
      ball(g, 0.5, '#ffffff', 0, 0.45, 0)
      ball(g, 0.35, '#ffffff', 0, 1.15, 0)
      cone(g, 0.06, 0.3, '#ff8a3d', 0, 1.15, 0.4, 6).rotation.x = Math.PI / 2
    }
  } else if (biome === 'candy') {
    if (r() < 0.5) {
      cyl(g, 0.06, 0.06, 1.8, '#ffffff', 0, 0.9, 0, 6)
      cyl(g, 0.6, 0.6, 0.15, ['#ff6b9a', '#b18cff', '#3ddcff'][Math.floor(r() * 3)], 0, 1.9, 0, 16).rotation.x = Math.PI / 2
    } else ball(g, 0.35 + r() * 0.3, ['#ff6b9a', '#ffd34d', '#8ce99a', '#b18cff'][Math.floor(r() * 4)], 0, 0.3, 0, 1).scale.y = 0.8
  }
  return g
}

/* ---------- the island ---------- */
// `look` is the owner's character; pass null for an island with only visitors on it (see setVisitors).
export { textSprite }

export function mountIsland(container, recipe, look, { onTap } = {}) {
  const r = rng(recipe.seed)
  const B = BIOME[recipe.biome]
  const night = recipe.timeOfDay === 'night'
  const s1 = r() * 6, s2 = r() * 6, s3 = r() * 6

  // Gentle bumps, flat near the edge; pixel islands go up in half-block steps.
  const heightAt = (x, z) => {
    if (B.voxel) { x = Math.round(x); z = Math.round(z) } // stand on the block you are over
    const d = Math.min(1, Math.hypot(x, z) / R)
    const h = (0.45 * Math.sin(x * 0.42 + s1) * Math.cos(z * 0.38 + s2) + 0.25 * Math.sin((x + z) * 0.3 + s3)) * (1 - d * d)
    return B.voxel ? Math.round(h * 2) / 2 : h
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  container.appendChild(renderer.domElement)
  renderer.domElement.style.touchAction = 'none'
  renderer.domElement.style.display = 'block'

  const scene = new THREE.Scene()
  const sky = new THREE.Color(B.sky[recipe.timeOfDay])
  scene.background = sky
  scene.fog = new THREE.Fog(sky, 45, 110)
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300)

  scene.add(new THREE.HemisphereLight(0xffffff, night ? 0x334466 : 0x8877aa, night ? 0.55 : 1.4))
  const sun = new THREE.DirectionalLight(recipe.timeOfDay === 'sunset' ? 0xffb27a : night ? 0x9fb4ff : 0xfff1d6, night ? 0.5 : 1.8)
  sun.position.set(14, 26, 10)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 70 })
  sun.shadow.camera.updateProjectionMatrix()
  scene.add(sun)

  const island = group(scene)
  const anim = []
  const tops = [] // meshes the character can tap on

  // Top surface: a polar grid so the edge is round, coloured per vertex.
  if (!B.voxel) {
    const rings = 22, segs = 72
    const pos = [], col = [], idx = []
    const c = new THREE.Color()
    const push = (x, z) => {
      pos.push(x, heightAt(x, z), z)
      c.set(B.top[Math.floor(r() * B.top.length)])
      col.push(c.r, c.g, c.b)
    }
    push(0, 0)
    for (let i = 1; i <= rings; i++) for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2, rad = (R * i) / rings
      push(Math.cos(a) * rad, Math.sin(a) * rad)
    }
    const v = (i, j) => (i === 0 ? 0 : 1 + (i - 1) * segs + (j % segs))
    for (let j = 0; j < segs; j++) idx.push(0, v(1, j + 1), v(1, j))
    for (let i = 1; i < rings; i++) for (let j = 0; j < segs; j++) idx.push(v(i, j), v(i, j + 1), v(i + 1, j), v(i, j + 1), v(i + 1, j + 1), v(i + 1, j))
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const top = mesh(island, geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }))
    tops.push(top)
    // Dirt band and rocky underside.
    // open-ended, so its lid cannot poke through dips in the ground
    mesh(island, new THREE.CylinderGeometry(R, R * 0.96, 1.4, 64, 1, true), mat(B.dirt, { side: THREE.DoubleSide }), 0, -0.65, 0)
    const under = new THREE.ConeGeometry(R * 0.96, 11, 28, 5, true)
    const p = under.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      if (y < -5.4) continue // keep the ring that meets the dirt band round
      const k = 1 + (r() - 0.5) * 0.35
      p.setX(i, p.getX(i) * k)
      p.setZ(i, p.getZ(i) * k)
      p.setY(i, y + (r() - 0.5) * 0.8)
    }
    under.computeVertexNormals()
    const rock = mesh(island, under, mat(B.rock, { side: THREE.DoubleSide }), 0, -6.85, 0)
    rock.rotation.x = Math.PI
  } else {
    // Pixel islands are made of blocks.
    const cells = []
    for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) if (Math.hypot(x, z) < R) cells.push([x, z])
    const geo = new THREE.BoxGeometry(1, 1, 1)
    const grass = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), cells.length)
    const d = new THREE.Object3D(), c = new THREE.Color()
    cells.forEach(([x, z], i) => {
      d.position.set(x, heightAt(x, z) - 0.5, z)
      d.updateMatrix()
      grass.setMatrixAt(i, d.matrix)
      grass.setColorAt(i, c.set(B.top[Math.floor(r() * B.top.length)]))
    })
    grass.receiveShadow = true
    island.add(grass)
    // An invisible flat disc to catch taps (block tops are within half a unit of it).
    const catcher = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshBasicMaterial({ visible: false }))
    catcher.rotation.x = -Math.PI / 2
    island.add(catcher)
    tops.push(catcher)
    const under = []
    for (let k = 1; k <= 9; k++) {
      const rad = R * (1 - k / 10)
      for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
        const dd = Math.hypot(x, z)
        if (dd < rad && dd > rad - 2.2 + r()) under.push([x, -k - 0.5, z, k])
      }
    }
    const dirt = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), under.length)
    under.forEach(([x, y, z, k], i) => {
      d.position.set(x, y, z)
      d.updateMatrix()
      dirt.setMatrixAt(i, d.matrix)
      dirt.setColorAt(i, c.set(k < 3 ? B.dirt : B.rock))
    })
    island.add(dirt)
  }

  // Waterfalls (or lava, chocolate, ice) pouring off the edge.
  const fallColour = { water: '#7fd3ff', lava: '#ff7a2a', pixelwater: '#5fd7ff', ice: '#cfeaff', chocolate: '#6b3e1f' }[B.fall]
  const falls = 1 + Math.floor(r() * 2)
  for (let i = 0; i < falls; i++) {
    const a = r() * Math.PI * 2
    const fall = group(island, Math.cos(a) * (R + 0.05), 0, Math.sin(a) * (R + 0.05))
    fall.rotation.y = -a + Math.PI / 2
    const m = B.fall === 'lava' ? glow(fallColour, 1.6) : mat(fallColour, { transparent: B.fall !== 'chocolate', opacity: 0.85 })
    if (B.fall === 'ice') {
      for (let k = 0; k < 6; k++) cone(fall, 0.25, 1.5 + r() * 2, m, -1 + k * 0.4, -1.5, 0.3, 6).rotation.x = Math.PI
    } else {
      const sheet = box(fall, 1.8, 9, 0.25, m, 0, -4.4, 0.25)
      sheet.castShadow = false
      const drops = []
      for (let k = 0; k < 6; k++) drops.push(box(fall, 0.25, 0.6, 0.3, m, -0.7 + k * 0.28, 0, 0.45))
      anim.push((t) => drops.forEach((dp, k) => { dp.position.y = -(((t * 3 + k * 1.3) % 9)) }))
    }
  }

  // Landmarks around a ring, each turned to face the middle; the character visits the spot in front of each.
  const visits = []
  const n = recipe.landmarks.length
  const start = r() * Math.PI * 2
  const spots = recipe.landmarks.map((name, i) => {
    const a = start + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.4
    const rad = 7.2 + r() * 1.2
    return { name, a, x: Math.cos(a) * rad, z: Math.sin(a) * rad }
  })
  const popIns = []
  spots.forEach((s, i) => {
    const g = group(island, s.x, heightAt(s.x, s.z), s.z)
    g.rotation.y = Math.atan2(-s.x, -s.z)
    L[s.name](g, anim, rng(recipe.seed + i + 1))
    const label = textSprite(LANDMARK_LABEL[s.name], { size: 1.25 })
    label.position.set(0, 5.6, 0)
    g.add(label)
    g.scale.setScalar(0.001)
    popIns.push({ g, at: 0.9 + i * 0.25, size: 1.35 })
    const vx = s.x * 0.62, vz = s.z * 0.62
    visits.push({ x: vx, z: vz, name: s.name })
  })

  // Decorations scattered where there is room.
  const taken = [...spots.map((s) => [s.x, s.z, 4]), [0, 0, 2.6]]
  for (let tries = 0, placed = 0; tries < 400 && placed < 26; tries++) {
    const a = r() * Math.PI * 2, rad = 2 + r() * (R - 3)
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad
    if (taken.some(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) < tr)) continue
    // keep the paths between the middle and each landmark clear
    if (visits.some((v) => {
      const t = Math.max(0, Math.min(1, (x * v.x + z * v.z) / (v.x * v.x + v.z * v.z)))
      return Math.hypot(x - v.x * t, z - v.z * t) < 1.4
    })) continue
    const d = decor(recipe.biome, island, r, anim)
    d.position.set(x, heightAt(x, z), z)
    d.rotation.y = r() * 6
    d.scale.setScalar(0.8 + r() * 0.5)
    taken.push([x, z, 1.6])
    placed++
  }

  // Floating particles: fireflies, embers, snow or stars.
  const pc = 160
  const pp = new Float32Array(pc * 3)
  for (let i = 0; i < pc; i++) {
    pp[i * 3] = (r() - 0.5) * 60
    pp[i * 3 + 1] = r() * 30 - 5
    pp[i * 3 + 2] = (r() - 0.5) * 60
  }
  const pgeo = new THREE.BufferGeometry()
  pgeo.setAttribute('position', new THREE.BufferAttribute(pp, 3))
  const pcol = recipe.biome === 'lava' ? 0xff8a3d : recipe.biome === 'snow' ? 0xffffff : night ? 0xfff3b0 : 0xffffff
  const points = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: pcol, size: recipe.biome === 'snow' ? 0.25 : 0.18, transparent: true, opacity: night || recipe.biome !== 'forest' ? 0.9 : 0.5 }))
  scene.add(points)
  const drift = recipe.biome === 'lava' ? 1.2 : recipe.biome === 'snow' ? -1.5 : 0.25

  // Clouds below the island.
  for (let i = 0; i < 10; i++) {
    const c = group(scene, (r() - 0.5) * 70, -8 - r() * 10, (r() - 0.5) * 70)
    for (let k = 0; k < 4; k++) ball(c, 2 + r() * 2, mat(night ? '#3a4466' : '#ffffff', { transparent: true, opacity: 0.9 }), k * 2.5, r(), r() * 2, 0).castShadow = false
  }

  /* ---------- the owner's character and flag ---------- */
  const me = look ? buildCharacter(look) : Object.assign(new THREE.Group(), { userData: { arms: [] } })
  me.position.set(0, heightAt(0, 0), 0)
  if (look) scene.add(me) // without an owner, `me` stays off the island and never shows
  me.visible = false
  let flag = null
  function plantFlag(name) {
    if (flag) island.remove(flag)
    flag = group(island, 1.6, heightAt(1.6, -1.2), -1.2)
    cyl(flag, 0.06, 0.06, 4, '#f3ecdd', 0, 2, 0, 8)
    const banner = textSprite(name, { bg: '#ffb84d', fg: '#2a1d00', size: 1.3 })
    banner.position.set(0, 3.6, 0)
    flag.add(banner)
    flag.userData.drop = 0
  }

  /* ---------- moving around ---------- */
  let target = null, idle = 1.5, userUntil = 0, walking = false, wander = true
  const clampToIsland = (x, z) => {
    const d = Math.hypot(x, z), max = R - 1.6
    return d > max ? [(x / d) * max, (z / d) * max] : [x, z]
  }
  function walkTo(x, z, byUser = false) {
    const [cx, cz] = clampToIsland(x, z)
    target = new THREE.Vector2(cx, cz)
    if (byUser) userUntil = clock.elapsedTime + 8
  }
  const randomStop = () => {
    const v = visits[Math.floor(Math.random() * visits.length)]
    return clampToIsland(v.x + (Math.random() - 0.5) * 1.6, v.z + (Math.random() - 0.5) * 1.6)
  }
  function nextStop() {
    walkTo(...randomStop())
  }

  /* ---------- visitors: other avatars wandering the island, each with a name tag ---------- */
  // Hooks for the interaction layer (client/src/interactions/islandInteractions.js): where visitors go next, and a per-frame step.
  let pickStop = null
  const frameHooks = []
  const MAX_VISITORS = 12
  const crowd = new Map() // key -> { g, target, idle }
  // Character geometry and materials are shared between characters; only the name tag is this visitor's own.
  const disposeTag = (g) => { const tag = g.userData.tag; tag.material.map.dispose(); tag.material.dispose() }
  function setVisitors(list = []) {
    const keep = new Set()
    for (const v of list.slice(0, MAX_VISITORS)) {
      const key = `${v.id}|${JSON.stringify(v.look ?? {})}`
      keep.add(key)
      if (crowd.has(key)) continue
      const g = buildCharacter(v.look ?? {})
      g.scale.setScalar(1.5) // big enough to pick out from the overview camera
      const tag = textSprite(String(v.name ?? ''), { size: 0.9 })
      tag.position.set(0, 2.6, 0)
      g.add(tag)
      g.userData.tag = tag
      const [x, z] = randomStop()
      g.position.set(x, heightAt(x, z), z)
      g.rotation.y = Math.random() * Math.PI * 2
      g.visible = false
      scene.add(g)
      crowd.set(key, { g, target: null, idle: Math.random() * 2, info: v })
    }
    for (const [key, c] of crowd) if (!keep.has(key)) { scene.remove(c.g); disposeTag(c.g); crowd.delete(key) }
  }

  // Camera: an overview that slowly circles, or a third-person view following the character.
  let mode = 'overview', yaw = 0.8, dist = 9, camTarget = new THREE.Vector3()
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  const el = renderer.domElement
  let down = null, pinch = null
  const fingers = new Set()
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId)
    fingers.add(e.pointerId)
    if (fingers.size > 1) { if (down) down.moved = true; return } // a pinch, never a tap
    down = { x: e.clientX, y: e.clientY, yaw, moved: false, id: e.pointerId }
  })
  el.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); down = null })
  el.addEventListener('pointermove', (e) => {
    if (!down || pinch) return
    const dx = e.clientX - down.x
    if (Math.abs(dx) + Math.abs(e.clientY - down.y) > 8) down.moved = true
    yaw = down.yaw - dx * 0.008
  })
  el.addEventListener('pointerup', (e) => {
    fingers.delete(e.pointerId)
    if (fingers.size) return // wait until every finger is up
    if (down && !down.moved && e.pointerId === down.id) {
      const rect = el.getBoundingClientRect()
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(tops)[0]
      if (hit && look && me.visible) {
        walkTo(hit.point.x, hit.point.z, true)
        onTap?.()
      }
    }
    down = null
  })
  el.addEventListener('wheel', (e) => { e.preventDefault(); dist = Math.min(18, Math.max(5, dist + e.deltaY * 0.01)) }, { passive: false })
  el.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 2) return
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
    if (pinch) dist = Math.min(18, Math.max(5, dist * (pinch / d)))
    pinch = d
  })
  el.addEventListener('touchend', () => { pinch = null })

  /* ---------- loop ---------- */
  const clock = new THREE.Clock()
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let built = 0
  const size = new THREE.Vector2()
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime
    const w = container.clientWidth, h = container.clientHeight
    if (!w || !h) return
    if (renderer.getSize(size).x !== w || size.y !== h) {
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }

    // Build animation: the island rises into view, then the landmarks pop in one by one.
    built = Math.min(1, built + dt / (still ? 0.01 : 1.1))
    const e = 1 - Math.pow(1 - built, 3)
    island.scale.setScalar(0.3 + 0.7 * e)
    island.position.y = (1 - e) * -6
    for (const p of popIns) {
      const k = Math.max(0, Math.min(1, (t - p.at) / 0.4))
      p.g.scale.setScalar(p.size * (k < 1 ? Math.max(0.001, k * (1.25 - 0.25 * k)) : 1))
    }
    const ready = t > 0.9 + n * 0.25 + 0.3
    if (look && !me.visible && ready) me.visible = true
    if (flag && flag.userData.drop < 1) {
      flag.userData.drop = Math.min(1, flag.userData.drop + dt * 2.5)
      flag.position.y = heightAt(1.6, -1.2) + (1 - flag.userData.drop) * 6
    }
    island.position.y += Math.sin(t * 0.6) * 0.15

    if (!still) for (const f of anim) f(t)

    // The character walks to its target, then rests, then wanders to another landmark.
    if (me.visible) {
      if (target) {
        const dx = target.x - me.position.x, dz = target.y - me.position.z
        const d = Math.hypot(dx, dz)
        if (d < 0.15) {
          target = null
          idle = 2 + Math.random() * 3
        } else {
          const step = Math.min(d, 3.2 * dt)
          me.position.x += (dx / d) * step
          me.position.z += (dz / d) * step
          const face = Math.atan2(dx, dz)
          let diff = face - me.rotation.y
          diff = Math.atan2(Math.sin(diff), Math.cos(diff))
          me.rotation.y += diff * Math.min(1, dt * 10)
        }
      } else if ((idle -= dt) <= 0 && t > userUntil && wander) nextStop()
      walking = !!target
      const ground = heightAt(me.position.x, me.position.z) + island.position.y
      me.position.y = ground + (walking && !still ? Math.abs(Math.sin(t * 9)) * 0.08 : 0)
      me.userData.arms.forEach((arm, i) => {
        arm.rotation.x = walking ? Math.sin(t * 9 + i * Math.PI) * 0.7 : Math.sin(t * 2 + i * Math.PI) * 0.12
      })
    }

    // Visitors stroll between the landmarks, stopping a while at each.
    for (const c of crowd.values()) {
      if (!c.g.visible) { if (ready) c.g.visible = true; else continue }
      if (c.target) {
        const dx = c.target[0] - c.g.position.x, dz = c.target[1] - c.g.position.z
        const d = Math.hypot(dx, dz)
        if (d < 0.15) { c.target = null; c.idle = 2 + Math.random() * 4 }
        else {
          const step = Math.min(d, 2.6 * dt)
          c.g.position.x += (dx / d) * step
          c.g.position.z += (dz / d) * step
          let diff = Math.atan2(dx, dz) - c.g.rotation.y
          diff = Math.atan2(Math.sin(diff), Math.cos(diff))
          c.g.rotation.y += diff * Math.min(1, dt * 10)
        }
      } else if ((c.idle -= dt) <= 0 && !still && !c.busy) c.target = pickStop?.(c) ?? randomStop()
      const moving = !!c.target && !still
      c.g.position.y = heightAt(c.g.position.x, c.g.position.z) + island.position.y + (moving ? Math.abs(Math.sin(t * 9)) * 0.08 : 0)
      c.g.userData.arms?.forEach((arm, i) => {
        arm.rotation.x = moving ? Math.sin(t * 9 + i * Math.PI) * 0.7 : Math.sin(t * 2 + i * Math.PI) * 0.12
      })
    }

    for (const f of frameHooks) f(t, dt)

    // Particles drift.
    const pa = pgeo.attributes.position
    for (let i = 0; i < pc; i++) {
      let y = pa.getY(i) + drift * dt
      if (y > 25) y = -5
      if (y < -5) y = 25
      pa.setY(i, y)
    }
    pa.needsUpdate = true

    // Camera.
    if (mode === 'overview') {
      if (!down && !still) yaw += dt * 0.12 // no auto-orbit for people who asked for less motion
      const od = 31 / Math.min(1, camera.aspect) // step back on narrow (phone) screens so the whole island fits
      camera.position.set(Math.sin(yaw) * od, od * 0.58, Math.cos(yaw) * od)
      camTarget.set(0, 0, 0)
    } else {
      const want = new THREE.Vector3(me.position.x + Math.sin(yaw) * dist, me.position.y + 3.2 + dist * 0.25, me.position.z + Math.cos(yaw) * dist)
      camera.position.lerp(want, Math.min(1, dt * 4))
      camTarget.lerp(new THREE.Vector3(me.position.x, me.position.y + 1.3, me.position.z), Math.min(1, dt * 6))
    }
    camera.lookAt(camTarget)
    renderer.render(scene, camera)
  })

  return {
    plantFlag,
    follow(on = true) {
      mode = on && look ? 'follow' : 'overview'
      if (on && look) {
        me.visible = true
        yaw = Math.atan2(camera.position.x - me.position.x, camera.position.z - me.position.z)
      }
    },
    walkTo: (x, z) => walkTo(x, z, true),
    setWander(on) { wander = on },
    setVisitors,
    interactions: {
      crowd,
      visits,
      clampToIsland,
      setPicker(fn) { pickStop = fn },
      onFrame(fn) { frameHooks.push(fn) },
    },
    get state() {
      return { mode, walking, target: target && [target.x, target.y], position: [me.position.x, me.position.z], visible: me.visible, flag: !!flag, landmarks: visits.map((v) => v.name),
        visitors: [...crowd.values()].map((c) => ({ visible: c.g.visible, walking: !!c.target, position: [c.g.position.x, c.g.position.z] })) }
    },
    dispose() {
      renderer.setAnimationLoop(null)
      scene.traverse((o) => {
        o.geometry?.dispose()
        for (const m of [].concat(o.material || [])) { m.map?.dispose(); if (![...mats.values()].includes(m)) m.dispose() }
      })
      renderer.dispose()
      el.remove()
    },
  }
}
