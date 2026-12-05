// Draws a character from its look (see look.js) out of simple Three.js shapes: no model files to load.
// The character stands with its feet at y = 0 and is about 2 units tall, facing +z.
import * as THREE from 'three'

const INK = '#2b2b33', CLOTH = '#f4f1ea', JEANS = '#3a4a6b', GLOW = '#ffb84d', RED = '#e63946', BLUSH = '#ff8fa3'
const HEAD = 1.5 // height of the middle of the head
const UP = new THREE.Vector3(0, 1, 0)

// Shapes and materials are made once and shared by every character, so building one allocates almost nothing.
const G = {
  sphere: new THREE.SphereGeometry(1, 24, 16),
  box: new THREE.BoxGeometry(1, 1, 1),
  torso: new THREE.CylinderGeometry(0.25, 0.33, 0.6, 24),
  skirt: new THREE.CylinderGeometry(0.3, 0.52, 0.42, 24),
  pants: new THREE.CylinderGeometry(0.31, 0.345, 0.32, 24),
  leg: new THREE.CapsuleGeometry(0.11, 0.3, 4, 12),
  arm: new THREE.CapsuleGeometry(0.085, 0.3, 4, 12),
  dome: new THREE.SphereGeometry(0.53, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  spike: new THREE.ConeGeometry(0.16, 0.34, 12),
  smile: new THREE.TorusGeometry(0.07, 0.016, 6, 12, Math.PI),
  lens: new THREE.TorusGeometry(0.11, 0.018, 8, 24),
  band: new THREE.TorusGeometry(0.56, 0.035, 8, 24, Math.PI),
  collar: new THREE.TorusGeometry(0.26, 0.07, 8, 24),
  cup: new THREE.CylinderGeometry(0.14, 0.14, 0.1, 20),
}
const SPIKES = [[0, 1, -0.2], [0.6, 0.8, -0.1], [-0.6, 0.8, -0.1], [0.35, 0.75, -0.6], [-0.35, 0.75, -0.6], [0, 0.9, 0.45]]
  .map(d => new THREE.Vector3(...d).normalize())

const materials = new Map()
function add(parent, geometry, colour, position, scale = 1, rotation = [0, 0, 0]) {
  if (!materials.has(colour)) materials.set(colour, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.75 }))
  const mesh = new THREE.Mesh(geometry, materials.get(colour))
  mesh.position.set(...position)
  mesh.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]))
  mesh.rotation.set(...rotation)
  parent.add(mesh)
  return mesh
}

export function buildCharacter(look) {
  const { skin, outfitColour: c, hairColour: h } = look
  const wears = (...outfits) => outfits.includes(look.outfit)
  const g = new THREE.Group()
  g.userData.arms = []

  if (look.boxes) {
    const U = 2 / 24 // one voxel: the grid is 24 tall and a character is 2 units tall
    look.boxes.forEach((b, i) => {
      const grow = i * 1e-4 // later boxes are a hair bigger, so details laid over a body do not flicker
      add(g, G.box, b.c, [(b.x + b.w / 2 - 8) * U, (b.y + b.h / 2) * U, (b.z + b.d / 2 - 8) * U], [b.w * U + grow, b.h * U + grow, b.d * U + grow])
    })
    return g
  }

  for (const x of [-0.15, 0.15]) {
    add(g, G.leg, wears('dress') ? skin : wears('overalls') ? c : JEANS, [x, 0.3, 0])
    add(g, G.sphere, CLOTH, [x, 0.07, 0.05], [0.13, 0.08, 0.19]) // shoe
    const arm = new THREE.Group() // turns at the shoulder, so the idle animation can swing it
    arm.position.set(x * 2.1, 0.98, 0)
    arm.rotation.z = x * 1.6
    add(arm, G.arm, wears('hoodie') ? c : wears('overalls') ? CLOTH : skin, [0, -0.2, 0])
    add(arm, G.sphere, skin, [0, -0.45, 0], 0.09) // hand
    if (wears('tee', 'dress')) add(arm, G.sphere, c, [0, -0.04, 0], 0.125) // short sleeve
    g.add(arm)
    g.userData.arms.push(arm)
  }

  add(g, G.torso, wears('overalls') ? CLOTH : c, [0, 0.75, 0])
  if (wears('dress')) add(g, G.skirt, c, [0, 0.52, 0])
  if (wears('hoodie')) {
    add(g, G.collar, c, [0, 1.05, -0.03], 1, [Math.PI / 2, 0, 0])
    add(g, G.sphere, c, [0, 1.1, -0.26], [0.26, 0.2, 0.16]) // hood
  }
  if (wears('overalls')) {
    add(g, G.pants, c, [0, 0.61, 0])
    add(g, G.box, c, [0, 0.86, 0.25], [0.3, 0.2, 0.08]) // bib
    for (const x of [-0.12, 0.12]) add(g, G.box, c, [x, 1, 0.2], [0.06, 0.14, 0.08]) // straps
  }

  add(g, G.sphere, skin, [0, HEAD, 0], 0.5)
  for (const x of [-0.17, 0.17]) {
    add(g, G.sphere, INK, [x, HEAD + 0.02, 0.455], [0.05, 0.065, 0.03]) // eye
    add(g, G.sphere, BLUSH, [x * 1.7, HEAD - 0.1, 0.385], [0.07, 0.045, 0.02])
  }
  add(g, G.smile, INK, [0, HEAD - 0.1, 0.485], 1, [0, 0, Math.PI])

  if (look.hair !== 'none') add(g, G.dome, h, [0, HEAD, 0], 1, [-0.4, 0, 0]) // tilted back to leave a forehead
  if (look.hair === 'long') add(g, G.sphere, h, [0, 1.22, -0.25], [0.5, 0.52, 0.3])
  if (look.hair === 'bun') add(g, G.sphere, h, [0, 2.02, -0.2], 0.2)
  if (look.hair === 'ponytail') {
    add(g, G.sphere, h, [0, 1.72, -0.52], 0.12)
    add(g, G.sphere, h, [0, 1.45, -0.66], [0.13, 0.32, 0.13], [0.35, 0, 0])
  }
  if (look.hair === 'spiky')
    for (const d of SPIKES) add(g, G.spike, h, [d.x * 0.6, HEAD + d.y * 0.6, d.z * 0.6]).quaternion.setFromUnitVectors(UP, d)

  if (look.accessory === 'glasses') {
    for (const x of [-0.17, 0.17]) add(g, G.lens, INK, [x, HEAD + 0.02, 0.49], 1, [0, x * 1.8, 0])
    add(g, G.box, INK, [0, HEAD + 0.02, 0.5], [0.12, 0.02, 0.02])
  }
  if (look.accessory === 'cap') {
    add(g, G.dome, GLOW, [0, HEAD + 0.04, 0], 1.07, [-0.35, 0, 0])
    add(g, G.sphere, GLOW, [0, HEAD + 0.22, 0.6], [0.3, 0.03, 0.24], [0.2, 0, 0]) // brim
  }
  if (look.accessory === 'headphones') {
    add(g, G.band, INK, [0, HEAD, 0])
    for (const x of [-0.55, 0.55]) add(g, G.cup, GLOW, [x, HEAD, 0], 1, [0, 0, Math.PI / 2])
  }
  if (look.accessory === 'scarf') {
    add(g, G.collar, RED, [0, 1.06, 0], 1.1, [Math.PI / 2, 0, 0])
    add(g, G.box, RED, [0.14, 0.86, 0.3], [0.13, 0.32, 0.05])
  }
  return g
}

function litScene() {
  const scene = new THREE.Scene()
  const sun = new THREE.DirectionalLight(0xffffff, 1.8)
  sun.position.set(2, 4, 3)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8877aa, 1.7), sun)
  return scene
}

// The live preview in the builder. Drag (or use the arrow keys) to turn the character.
// Throws if the phone cannot do WebGL; the pickers still work without it.
export function mountPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = litScene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  camera.position.set(0, 1.35, 4.9)
  camera.lookAt(0, 1.1, 0)
  const turntable = new THREE.Group()
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25 }))
  shadow.rotation.x = -Math.PI / 2
  scene.add(turntable, shadow)

  let character, dragX = null, pop = 0
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); dragX = e.clientX }
  canvas.onpointermove = e => {
    if (dragX === null) return
    turntable.rotation.y += (e.clientX - dragX) * 0.012
    dragX = e.clientX
  }
  canvas.onpointerup = canvas.onpointercancel = () => { dragX = null }
  canvas.onkeydown = e => {
    if (e.key === 'ArrowLeft') turntable.rotation.y -= 0.3
    if (e.key === 'ArrowRight') turntable.rotation.y += 0.3
  }

  const size = new THREE.Vector2()
  renderer.setAnimationLoop(ms => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !character) return // hidden, for example inside a closed panel
    if (renderer.getSize(size).x !== w || size.y !== h) {
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    if (!still) {
      const t = ms / 1000
      character.position.y = Math.abs(Math.sin(t * 2)) * 0.03
      character.userData.arms.forEach((arm, i) => { arm.rotation.x = Math.sin(t * 2 + i * Math.PI) * 0.18 })
      character.scale.setScalar(1 - 0.12 * pop) // a small bounce when a part changes
      pop *= 0.85
    }
    renderer.render(scene, camera)
  })

  return look => {
    turntable.remove(character)
    character = buildCharacter(look)
    turntable.add(character)
    pop = 1
  }
}

// A small picture of a look, as an image URL: head and shoulders, or the whole body for a voxel character
// (its head could be anywhere). Each look is drawn once.
// Returns undefined when the phone cannot do WebGL.
const portraits = new Map()
let studio
export function portrait(look) {
  const key = JSON.stringify(look)
  if (portraits.has(key)) return portraits.get(key)
  if (studio === undefined) {
    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setSize(128, 128, false)
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
      studio = { renderer, camera, scene: litScene() }
    } catch {
      studio = null
    }
  }
  if (!studio) return
  studio.camera.position.set(0, ...(look.boxes ? [1.15, 4.8] : [HEAD + 0.05, 3.3]))
  studio.camera.lookAt(0, look.boxes ? 1 : HEAD - 0.03, 0)
  const character = buildCharacter(look)
  character.rotation.y = 0.35
  studio.scene.add(character)
  studio.renderer.render(studio.scene, studio.camera)
  const url = studio.renderer.domElement.toDataURL()
  studio.scene.remove(character)
  portraits.set(key, url)
  return url
}
