// The village simulation. No AI in here: avatars move by simple rules, and the
// server asks the model for words only when two of them actually meet.

export const MAX_MEETINGS_PER_TICK = 3 // bounds model spend: 3 calls per tick, whatever the crowd size

export const bondKey = (a, b) => [a, b].sort().join('|')

const pick = (items, weights, rand) => {
  let r = rand() * weights.reduce((s, w) => s + w, 0)
  return items.find((_, i) => (r -= weights[i]) < 0) ?? items.at(-1)
}

const shuffle = (items, rand) => {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Moves avatars between worlds (a world's id is its owner's avatar id), logs the
// arrivals, and returns the pairs that met this tick as [avatar, avatar, world owner].
export function tick(state, rand = Math.random) {
  const avatars = Object.values(state.avatars)
  for (const a of avatars) {
    if (avatars.length < 2 || rand() > 0.4) continue
    const options = avatars.filter(o => o.id !== a.at)
    // Friends' worlds and home pull harder than strangers' worlds.
    const weights = options.map(o => (o.id === a.id ? 2 : 1 + (state.bonds[bondKey(a.id, o.id)] ?? 0)))
    const host = pick(options, weights, rand)
    a.at = host.id
    state.events.push({
      t: Date.now(),
      who: [...new Set([a.id, host.id])],
      text: host.id === a.id ? `${a.name} went back home.` : `${a.name} wandered into ${host.world.name}.`,
    })
  }

  const byWorld = Object.groupBy(avatars, a => a.at)
  return shuffle(Object.values(byWorld).filter(g => g.length > 1), rand)
    .slice(0, MAX_MEETINGS_PER_TICK)
    .map(group => [...shuffle(group, rand).slice(0, 2), state.avatars[group[0].at]])
}
