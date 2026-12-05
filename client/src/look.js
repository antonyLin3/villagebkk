// What a character can look like. The server uses this to check what phones send,
// and the page uses it to build the pickers, so the two cannot drift apart.

export const SKINS = ['#f6d7bd', '#e8b98f', '#c98e62', '#a16b43', '#70452b', '#4a2c1a']
export const HAIR = ['short', 'long', 'bun', 'ponytail', 'spiky', 'none']
export const OUTFITS = ['tee', 'hoodie', 'dress', 'overalls']
export const ACCESSORIES = ['none', 'glasses', 'cap', 'headphones', 'scarf']
const HAIR_COLOURS = ['#1f1a17', '#4a2f1d', '#8a5a2b', '#d9a441', '#b5422c', '#8d99ae', '#e56b9f', '#3a86ff']
const OUTFIT_COLOURS = ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#3a86ff', '#8338ec', '#ff70a6', '#f1faee']

export const colour = v => (/^#[0-9a-f]{6}$/i.test(v) ? v : null)
const oneOf = (list, v) => (list.includes(v) ? v : null)

// Returns a look with only the known fields, or null if any of them is missing or made up.
export function cleanLook(l) {
  const look = {
    skin: oneOf(SKINS, l?.skin),
    hair: oneOf(HAIR, l?.hair),
    hairColour: colour(l?.hairColour),
    outfit: oneOf(OUTFITS, l?.outfit),
    outfitColour: colour(l?.outfitColour),
    accessory: oneOf(ACCESSORIES, l?.accessory),
  }
  return Object.values(look).every(Boolean) ? look : null
}

// A character Claude built from a description: coloured boxes on a voxel grid 16 wide (x),
// 24 tall (y, 0 is the ground) and 16 deep (z, the front). Boxes that do not fit are dropped.
export function cleanBoxes(l) {
  const fits = (at, size, max) => Number.isInteger(at) && Number.isInteger(size) && at >= 0 && size >= 1 && at + size <= max
  const boxes = (Array.isArray(l?.boxes) ? l.boxes : [])
    .filter(b => b && fits(b.x, b.w, 16) && fits(b.y, b.h, 24) && fits(b.z, b.d, 16) && colour(b.c))
    .slice(0, 100)
    .map(({ x, y, z, w, h, d, c }) => ({ x, y, z, w, h, d, c }))
  return boxes.length ? { boxes } : null
}

export function randomLook(rand = Math.random) {
  const any = list => list[Math.floor(rand() * list.length)]
  return {
    skin: any(SKINS),
    hair: any(HAIR),
    hairColour: any(HAIR_COLOURS),
    outfit: any(OUTFITS),
    outfitColour: any(OUTFIT_COLOURS),
    accessory: any(ACCESSORIES),
  }
}
