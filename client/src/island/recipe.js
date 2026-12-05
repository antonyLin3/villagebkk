// What a personal island can be made of. The server checks recipes against these lists
// (the same way look.js works for characters), and the page builds the island from them.
// A recipe is small data, not a picture: { biome, timeOfDay, name, tagline, landmarks[], seed }.

export const BIOMES = ['forest', 'lava', 'pixel', 'beach', 'snow', 'candy']
export const TIMES = ['day', 'sunset', 'night']
export const LANDMARKS = [
  'treehouse', 'teaHut', 'campfire', 'garden', 'pond', 'volcano', 'foodStall', 'gym', 'drumStage',
  'arcade', 'easel', 'catHouse', 'musicStage', 'library', 'telescope', 'cafe', 'surfShack', 'bakery',
]
export const BIOME_LABEL = { forest: 'Forest', lava: 'Lava', pixel: 'Pixel', beach: 'Beach', snow: 'Snow', candy: 'Candy' }
export const LANDMARK_LABEL = {
  treehouse: 'Treehouse', teaHut: 'Tea hut', campfire: 'Campfire', garden: 'Garden', pond: 'Koi pond',
  volcano: 'Volcano', foodStall: 'Food stall', gym: 'Outdoor gym', drumStage: 'Drum stage', arcade: 'Arcade',
  easel: 'Painting spot', catHouse: 'Cat corner', musicStage: 'Music stage', library: 'Little library',
  telescope: 'Stargazing spot', cafe: 'Café', surfShack: 'Surf shack', bakery: 'Bakery',
}
const MAX_LANDMARKS = 4

// Words that point at a biome or a landmark. Matching is on whole-ish words, case-insensitive.
const BIOME_WORDS = {
  forest: ['forest', 'tree', 'wood', 'nature', 'hike', 'hiking', 'bird', 'camp', 'green', 'moss', 'quiet', 'calm', 'tea', 'plant', 'garden', 'jungle', 'peaceful'],
  lava: ['lava', 'volcano', 'fire', 'hot', 'spicy', 'gym', 'competitive', 'loud', 'energetic', 'drum', 'intense', 'sport', 'running', 'power', 'dragon'],
  pixel: ['pixel', 'game', 'gaming', 'gamer', 'arcade', 'retro', '8-bit', 'code', 'coding', 'computer', 'draw', 'drawing', 'anime', 'neon', 'digital', 'minecraft'],
  beach: ['beach', 'sea', 'ocean', 'surf', 'surfing', 'sun', 'sunny', 'swim', 'swimming', 'relax', 'tropical', 'coconut', 'chill', 'wave', 'sand'],
  snow: ['snow', 'ice', 'winter', 'cold', 'ski', 'skiing', 'mountain', 'cozy', 'penguin', 'frozen', 'christmas', 'arctic'],
  candy: ['candy', 'sweet', 'cake', 'dessert', 'bake', 'baking', 'pink', 'cute', 'kawaii', 'sugar', 'chocolate', 'bakery', 'cookie', 'pastel'],
}
export const LANDMARK_WORDS = {
  treehouse: ['treehouse', 'tree', 'climb', 'forest'],
  teaHut: ['tea', 'matcha'],
  campfire: ['camp', 'camping', 'campfire', 'bonfire', 'story', 'stories'],
  garden: ['garden', 'gardening', 'plant', 'plants', 'flower', 'flowers', 'grow'],
  pond: ['fish', 'fishing', 'koi', 'pond', 'lake'],
  volcano: ['volcano', 'lava'],
  foodStall: ['food', 'cook', 'cooking', 'ramen', 'noodle', 'noodles', 'spicy', 'eat', 'eating', 'som tam', 'street food'],
  gym: ['gym', 'workout', 'fitness', 'run', 'running', 'sport', 'sports', 'football', 'muay thai', 'boxing'],
  drumStage: ['drum', 'drums', 'drummer', 'beat', 'taiko'],
  arcade: ['game', 'games', 'gaming', 'gamer', 'arcade'],
  easel: ['draw', 'drawing', 'paint', 'painting', 'art', 'sketch', 'watercolour', 'watercolor', 'artist'],
  catHouse: ['cat', 'cats', 'kitten', 'pet', 'pets', 'dog', 'dogs'],
  musicStage: ['music', 'sing', 'singing', 'karaoke', 'band', 'synth', 'synthesizer', 'guitar', 'dj', 'concert'],
  library: ['book', 'books', 'read', 'reading', 'write', 'writing', 'study', 'poetry'],
  telescope: ['star', 'stars', 'space', 'astronomy', 'telescope', 'stargazing', 'moon', 'planet'],
  cafe: ['coffee', 'cafe', 'café', 'latte', 'espresso'],
  surfShack: ['surf', 'surfing', 'surfer', 'beach'],
  bakery: ['bake', 'baking', 'bread', 'cake', 'pastry', 'baker', 'bakery'],
}
const BIOME_DEFAULTS = {
  forest: ['treehouse', 'pond', 'campfire'],
  lava: ['volcano', 'foodStall', 'drumStage'],
  pixel: ['arcade', 'easel', 'catHouse'],
  beach: ['surfShack', 'cafe', 'pond'],
  snow: ['cafe', 'telescope', 'campfire'],
  candy: ['bakery', 'garden', 'catHouse'],
}
const NIGHT_WORDS = ['night', 'night owl', 'star', 'stars', 'moon', 'neon', 'midnight', 'dark']
const SUNSET_WORDS = ['sunset', 'evening', 'dusk', 'golden hour', 'dreamy', 'dream']

export function hashSeed(s) {
  let h = 2166136261
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}

const count = (text, words) => {
  let n = 0
  for (const w of words) {
    const re = new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')}`, 'i')
    if (re.test(text)) n++
  }
  return n
}

const clip = (s, max) => {
  const t = String(s ?? '').replace(/[<>"]/g, '').replace(/\s+/g, ' ').trim()
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`
}

// Plans an island from the registration answers with plain word matching: no AI needed.
// `reroll` gives a different (but still fitting) take: another layout, and the next-best biome.
export function planIsland({ name = '', personality = '', hobbies = '', world = '' }, reroll = 0) {
  const scores = BIOMES.map((b) => ({
    b,
    s: 3 * count(world, BIOME_WORDS[b]) + 2 * count(hobbies, BIOME_WORDS[b]) + count(personality, BIOME_WORDS[b]),
  }))
  const seed = hashSeed(`${name}|${world}|${reroll}`)
  const ranked = scores.filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.b)
  const pool = ranked.length ? ranked.slice(0, 2) : BIOMES
  const biome = ranked.length ? pool[reroll % pool.length] : BIOMES[seed % BIOMES.length]

  const said = `${world} ${hobbies}`
  const matched = LANDMARKS.map((l) => ({ l, s: 2 * count(said, LANDMARK_WORDS[l]) + count(personality, LANDMARK_WORDS[l]) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.l)
  let landmarks = [...new Set([...matched, ...BIOME_DEFAULTS[biome]])].slice(0, MAX_LANDMARKS)
  if (biome === 'lava' && !landmarks.includes('volcano')) landmarks = ['volcano', ...landmarks.slice(0, MAX_LANDMARKS - 1)]

  const all = `${world} ${personality} ${hobbies}`
  const timeOfDay = count(all, NIGHT_WORDS) ? 'night' : count(all, SUNSET_WORDS) ? 'sunset' : 'day'
  const who = clip(name, 24) || 'Someone'
  return {
    biome,
    timeOfDay,
    name: clip(`${who}'s ${BIOME_LABEL[biome]} Island`, 40),
    tagline: clip(world || `A ${BIOME_LABEL[biome].toLowerCase()} island for someone who loves ${hobbies || 'a good day out'}.`, 140),
    landmarks,
    seed,
  }
}

// Returns a recipe with only known values, or null if anything is missing or made up.
export function cleanIsland(r) {
  if (!r || typeof r !== 'object') return null
  const landmarks = Array.isArray(r.landmarks) ? [...new Set(r.landmarks)] : []
  const island = {
    biome: BIOMES.includes(r.biome) ? r.biome : null,
    timeOfDay: TIMES.includes(r.timeOfDay) ? r.timeOfDay : null,
    name: typeof r.name === 'string' && clip(r.name, 40) ? clip(r.name, 40) : null,
    tagline: typeof r.tagline === 'string' && clip(r.tagline, 140) ? clip(r.tagline, 140) : null,
    landmarks:
      landmarks.length >= 1 && landmarks.length <= MAX_LANDMARKS && landmarks.every((l) => LANDMARKS.includes(l)) ? landmarks : null,
    seed: Number.isInteger(r.seed) && r.seed >= 0 && r.seed < 2 ** 32 ? r.seed : null,
  }
  return Object.values(island).every((v) => v !== null) ? island : null
}
