// Things a person can put in their world. Each one is something to talk about and an activity to
// do together. The server checks what phones send against this list; the interaction module draws them.

export const THINGS = {
  oven: { label: 'brick oven', words: ['bak', 'bread', 'cook', 'food', 'pastr', 'cake'] },
  guitar: { label: 'guitar corner', words: ['guitar', 'music', 'song', 'band', 'synth', 'sing', 'piano'] },
  telescope: { label: 'telescope', words: ['star', 'space', 'astro', 'science', 'night'] },
  pond: { label: 'koi pond', words: ['fish', 'pond', 'calm', 'nature', 'water'] },
  tree: { label: 'shade tree', words: ['tree', 'nature', 'hik', 'outdoor', 'nap', 'read'] },
  flowers: { label: 'flower bed', words: ['garden', 'flower', 'plant'] },
  grill: { label: 'noodle cart', words: ['street food', 'noodle', 'spicy', 'food', 'coffee', 'eat'] },
  kite: { label: 'kite', words: ['kite', 'run', 'sport', 'bike', 'outdoor', 'fly'] },
  easel: { label: 'easel', words: ['paint', 'art', 'draw', 'watercolour', 'watercolor', 'photo', 'design'] },
  bookshelf: { label: 'bookshelf', words: ['book', 'read', 'chess', 'board game', 'write', 'story'] },
  lantern: { label: 'lantern post', words: ['photo', 'night', 'party', 'organis', 'organiz', 'light'] },
}

export const MAX_THINGS = 12

// Returns a clean list of { type, x, z } inside an island of radius 6.4, or null if anything is off.
export function cleanThings(list) {
  if (!Array.isArray(list) || list.length > MAX_THINGS) return null
  const out = []
  for (const t of list) {
    const x = Number(t?.x), z = Number(t?.z)
    if (!THINGS[t?.type] || !Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x, z) > 6.4) return null
    out.push({ type: t.type, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 })
  }
  return out
}

// What someone is likely into, read from their hobbies: the thing types whose words appear, best first.
export function likesFrom(hobbies = '') {
  const h = hobbies.toLowerCase()
  return Object.entries(THINGS)
    // match at the start of a word, so "street" doesn't count as "tree" or "eat"
    .map(([type, { words }]) => [type, words.filter((w) => new RegExp(`\\b${w}`).test(h)).length])
    .filter(([, n]) => n)
    .sort((a, b) => b[1] - a[1])
    .map(([type]) => type)
}

// How outgoing someone is, 0.15 to 0.95, from words in their personality. Only this number leaves
// the server, not the text itself.
export function energyFrom(personality = '') {
  const p = personality.toLowerCase()
  const up = /(talkative|energetic|outgoing|loud|social|organis|organiz|curious|bubbly)/.test(p) ? 0.3 : 0
  const down = /(quiet|shy|gentle|dreamy|calm|introvert|dry|reserved)/.test(p) ? 0.3 : 0
  return Math.min(0.95, Math.max(0.15, 0.5 + up - down))
}
