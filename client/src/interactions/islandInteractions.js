// Interactions on a personal island (main's 3D island, see ../island/buildIsland.js).
// Who is on the island comes from the village server. Here each visitor heads for the landmarks that
// match their own hobbies, and when two of them end up at the same landmark they stop, talk (lines
// written by the server from both people's registration) and then do the landmark's activity together.
import { textSprite } from '../island/buildIsland.js'
import { LANDMARK_LABEL, LANDMARK_WORDS } from '../island/recipe.js'

// The activity each landmark offers, as what two people do there together.
const DO = {
  treehouse: ['🌳', 'climbed the treehouse'], teaHut: ['🍵', 'shared a pot of tea'], campfire: ['🔥', 'told stories by the fire'],
  garden: ['🌱', 'planted seedlings'], pond: ['🐟', 'fed the koi'], volcano: ['🌋', 'watched the lava glow'],
  foodStall: ['🍜', 'cooked spicy noodles'], gym: ['💪', 'did a workout'], drumStage: ['🥁', 'jammed on the drums'],
  arcade: ['🕹️', 'played arcade games'], easel: ['🎨', 'painted side by side'], catHouse: ['🐱', 'played with the cats'],
  musicStage: ['🎸', 'played a song together'], library: ['📚', 'swapped books'], telescope: ['🔭', 'looked at the stars'],
  cafe: ['☕', 'had coffee'], surfShack: ['🏄', 'went surfing'], bakery: ['🥐', 'baked bread'],
}

// Which landmarks someone is into, from the hobbies they registered.
const likesOf = (hobbies = '') => {
  const h = hobbies.toLowerCase()
  return Object.entries(LANDMARK_WORDS).filter(([, words]) => words.some((w) => new RegExp(`\\b${w}`).test(h))).map(([k]) => k)
}

let people = null // name -> { hobbies, energy }, from the village snapshot
const loadPeople = () =>
  (people ??= fetch('/api/village')
    .then((r) => r.json())
    .then((v) => Object.fromEntries(v.worlds.map((w) => [w.owner, { hobbies: w.hobbies ?? '', energy: w.energy ?? 0.5 }])))
    .catch(() => ({})))

export function attachInteractions(island, { owner } = {}) {
  const hooks = island?.interactions
  if (!hooks) return () => {}
  const { crowd, visits, clampToIsland } = hooks
  let alive = true
  let who = {}
  loadPeople().then((p) => { who = p })
  const met = new Map() // pair -> { times, until, memories }
  const pairKey = (a, b) => [a.info.name, b.info.name].sort().join('|')
  const likes = (c) => (c.likes ??= likesOf(who[c.info.name]?.hobbies))

  // Next stop: mostly the landmarks this person likes, sometimes anywhere.
  hooks.setPicker((c) => {
    const liked = visits.filter((v) => likes(c).includes(v.name))
    const pool = liked.length && Math.random() < 0.75 ? liked : visits
    const v = pool[Math.floor(Math.random() * pool.length)]
    c.at = v.name
    return clampToIsland(v.x + (Math.random() - 0.5) * 1.6, v.z + (Math.random() - 0.5) * 1.6)
  })

  const bubbles = []
  function say(c, text, secs) {
    const old = c.g.userData.bubble
    if (old) { c.g.remove(old); old.material.map.dispose(); old.material.dispose() }
    const s = textSprite(text.length > 44 ? text.slice(0, 43) + '…' : text, { bg: 'rgba(255,255,255,.95)', fg: '#1d1b26', size: 0.75 })
    s.position.set(0, 3.4, 0)
    c.g.add(s)
    c.g.userData.bubble = s
    bubbles.push({ c, s, until: performance.now() + secs * 1000 })
  }

  const talks = []
  async function meet(a, b, place, now) {
    const key = pairKey(a, b)
    const r = met.get(key) ?? { times: 0, memories: [] }
    r.until = now + 40
    met.set(key, r)
    for (const c of [a, b]) { c.busy = true; c.target = null }
    // face each other
    a.g.rotation.y = Math.atan2(b.g.position.x - a.g.position.x, b.g.position.z - a.g.position.z)
    b.g.rotation.y = Math.atan2(a.g.position.x - b.g.position.x, a.g.position.z - b.g.position.z)
    say(a, '💬', 3)
    let out = null
    try {
      const res = await fetch('/api/talk', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ a: a.info.name, b: b.info.name, host: owner, place: LANDMARK_LABEL[place], timesMet: r.times, memories: r.memories }),
      })
      out = res.ok ? await res.json() : null
    } catch { /* fall through */ }
    if (!alive) return
    const lines = out?.lines?.length ? out.lines : [{ speaker: a.info.name, line: 'Hi!' }, { speaker: b.info.name, line: 'Hey there!' }]
    talks.push({ a, b, place, r, did: out?.did, lines, i: 0, next: 0 })
  }

  hooks.onFrame((t) => {
    const now = performance.now()
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const { c, s, until } = bubbles[i]
      if (now > until || c.g.userData.bubble !== s) {
        if (c.g.userData.bubble === s) { c.g.remove(s); s.material.map.dispose(); s.material.dispose(); c.g.userData.bubble = null }
        bubbles.splice(i, 1)
      }
    }
    // Conversations, one line at a time, then the activity together.
    for (let i = talks.length - 1; i >= 0; i--) {
      const k = talks[i]
      if (now < k.next) continue
      if (k.i < k.lines.length) {
        const l = k.lines[k.i++]
        const c = l.speaker === k.a.info.name ? k.a : k.b
        say(c, l.line, 2.6)
        k.next = now + 1400 + l.line.length * 45
      } else if (!k.acting) {
        k.acting = true
        const [emoji] = DO[k.place] ?? ['✨']
        say(k.a, emoji, 4); say(k.b, emoji, 4)
        k.next = now + 4000
      } else {
        const did = k.did || DO[k.place]?.[1] || 'spent time together'
        k.r.times++
        k.r.memories = [...k.r.memories, `${did} at the ${LANDMARK_LABEL[k.place]}`].slice(-3)
        for (const c of [k.a, k.b]) { c.busy = false; c.idle = 1 + Math.random() * 2; c.g.position.y = c.g.position.y }
        talks.splice(i, 1)
      }
    }
    // Acting: a happy bounce while they do the thing together.
    for (const k of talks) if (k.acting) for (const c of [k.a, k.b]) c.g.position.y += Math.abs(Math.sin(t * 9)) * 0.15

    // Two free visitors standing at the same landmark meet.
    const free = [...crowd.values()].filter((c) => c.g.visible && !c.busy && !c.target && c.at)
    for (let i = 0; i < free.length; i++)
      for (let j = i + 1; j < free.length; j++) {
        const a = free[i], b = free[j]
        if (a.busy || b.busy || a.at !== b.at) continue
        if (Math.hypot(a.g.position.x - b.g.position.x, a.g.position.z - b.g.position.z) > 3) continue
        if ((met.get(pairKey(a, b))?.until ?? 0) > t) continue
        meet(a, b, a.at, t)
      }
  })

  return () => { alive = false }
}
