import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { Avatar } from '../models/avatar.model.js';
import { tick, bondKey } from './sim.provider.js';
import { inventIsland, inventLook, inventWorld, tellMeeting, SHAPES } from './llm.provider.js';
import { planIsland, cleanIsland, hashSeed } from '../../client/src/island/recipe.js';
import { rateGate } from './rateGate.js';
// The page builds its pickers from the same lists, so the two cannot drift apart.
import { cleanBoxes, cleanLook, randomLook, colour } from '../../client/src/look.js';

const TICK_MS = 20_000;

// ponytail: the whole village is one JSON file. Move to a database when one process is not enough.
const DATA_DIR = process.env.DATA_DIR ?? 'data';
const FILE = `${DATA_DIR}/state.json`;
mkdirSync(DATA_DIR, { recursive: true });
const state = existsSync(FILE) ? JSON.parse(readFileSync(FILE)) : { avatars: {}, events: [], bonds: {} };
const save = () => {
  writeFileSync(`${FILE}.tmp`, JSON.stringify(state));
  renameSync(`${FILE}.tmp`, FILE);
};

const hash = (token) => createHash('sha256').update(token).digest('hex');
const fail = (status, message) => Object.assign(new Error(message), { status });

// The controller pushes a fresh view to every open phone whenever the village changes.
const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
const changed = () => listeners.forEach((fn) => fn());

// Participant text ends up inside model prompts and other people's screens:
// bound its length, and drop angle brackets and double quotes so it cannot close our prompt tags
// or break out of their name="..." attributes.
const text = (v, max) => {
  const s = typeof v === 'string' ? v.replace(/[<>"]/g, '').trim() : '';
  return s && s.length <= max ? s : null;
};

function cleanWorld(w) {
  const world = {
    name: text(w?.name, 40),
    look: text(w?.look, 300),
    happens: text(w?.happens, 300),
    ground: colour(w?.ground),
    accent: colour(w?.accent),
    shape: SHAPES.includes(w?.shape) ? w.shape : null,
  };
  return Object.values(world).every(Boolean) ? world : null;
}

const PALETTES = [['#2d6a4f', '#d8f3dc'], ['#1d3557', '#a8dadc'], ['#bc6c25', '#fefae0'], ['#5a189a', '#e0aaff']];
function plainWorld(avatar) {
  const n = randomBytes(1)[0];
  const [ground, accent] = PALETTES[n % PALETTES.length];
  return {
    name: `${avatar.name}'s place`,
    look: avatar.worldType ?? 'A quiet corner of the village.',
    happens: `People here enjoy ${avatar.hobbies}.`,
    ground,
    accent,
    shape: SHAPES[(n >> 2) % SHAPES.length],
  };
}

export const findByToken = (token) =>
  (token && Object.values(state.avatars).find((a) => a.tokenHash === hash(token))) || null;

const byName = (name) => Object.values(state.avatars).find((a) => a.name.toLowerCase() === name?.toLowerCase());

// The village as each of the given avatars sees it (an unknown id is someone who has not joined).
// Every world is public, but the feed and the friends list are only yours.
export function views(ids) {
  const all = Object.values(state.avatars);
  const here = Object.groupBy(all, (a) => a.at);
  const worlds = all.map((a) => ({
    id: a.id,
    owner: a.name,
    ...a.world,
    island: a.island ?? null,
    here: (here[a.id] ?? []).map((o) => ({ id: o.id, name: o.name, look: o.look })),
  }));
  return ids.map((id) => {
    const me = state.avatars[id];
    return {
      // `prompted` is false for the demo neighbours, who have no description for Claude to build from.
      me: me
        ? { id, name: me.name, look: me.look, island: me.island ?? null, building: building.has(id), prompted: Boolean(me.appearance) }
        : null,
      worlds,
      events: me
        ? state.events.filter((e) => e.who.includes(id)).slice(-50).reverse().map(({ t, text }) => ({ t, text }))
        : [],
      friends: me
        ? all
            .map((o) => ({ name: o.name, met: state.bonds[bondKey(id, o.id)] ?? 0 }))
            .filter((f) => f.met)
            .sort((a, b) => b.met - a.met)
        : [],
    };
  });
}

// Asks Claude for the avatar's voxel character and its world, from what its owner typed at sign-up.
// Nobody waits on this: every open phone sees the result arrive, and until then the avatar keeps what it has.
// Each build is two model calls, so they are rationed: a few per avatar, and a ceiling per day for the whole village.
// ponytail: sign-up itself is open to anyone with the link. Add a join code if the day's ceiling is not enough.
const BUILDS_PER_AVATAR = 4;
const BUILDS_PER_DAY = Number(process.env.BUILDS_PER_DAY ?? 300);
const building = new Set();
const today = { day: '', builds: 0 };
export function build(avatar) {
  if (!avatar.appearance) throw fail(400, 'This avatar has no description to build from.');
  if (building.has(avatar.id)) return;
  const day = new Date().toDateString();
  if (today.day !== day) Object.assign(today, { day, builds: 0 });
  if ((avatar.builds ?? 0) >= BUILDS_PER_AVATAR) throw fail(429, 'This avatar has been rebuilt as many times as it can be.');
  if (today.builds >= BUILDS_PER_DAY) throw fail(429, 'The village has built all the characters it can today.');
  avatar.builds = (avatar.builds ?? 0) + 1;
  today.builds++;
  building.add(avatar.id);
  const { look, world } = avatar;
  changed();
  Promise.all([inventLook(avatar), inventWorld(avatar)])
    .then(([boxes, invented]) => {
      // Keep whatever the participant changed by hand while the model was working.
      if (avatar.look === look) avatar.look = cleanBoxes(boxes) ?? look;
      if (avatar.world === world) avatar.world = cleanWorld(invented) ?? world;
      save();
    })
    .catch(console.error)
    .finally(() => {
      building.delete(avatar.id);
      changed();
    });
}

// Sign-up answers straight away with a stand-in character and world, then Claude builds the real ones
// from the two prompts (about a minute) and every open phone sees them arrive.
// ponytail: each sign-up costs two model calls and nothing limits sign-ups. Add a join code if the link gets out.
export function register(input) {
  const name = text(input?.name, 30);
  const appearance = text(input?.appearance, 300);
  const personality = text(input?.personality, 500);
  const hobbies = text(input?.hobbies, 200);
  const worldType = text(input?.worldType, 300);
  if (!name || !appearance || !personality || !hobbies || !worldType)
    throw fail(400, 'Fill in every field: name up to 30 characters, personality up to 500, hobbies up to 200, and up to 300 each for the character and the world.');
  if (byName(name)) throw fail(409, 'That name is taken. Pick another one.'); // people log in with it

  const avatar = new Avatar({ name, appearance, personality, hobbies, worldType, look: randomLook() });
  avatar.world = plainWorld(avatar);
  const token = randomBytes(24).toString('hex');
  avatar.tokenHash = hash(token);
  state.avatars[avatar.id] = avatar;
  save();
  try {
    build(avatar);
  } catch {
    changed(); // over the day's ceiling: the avatar keeps its stand-in character and world
  }
  return token;
}

// Island recipes. Anyone can ask for a preview (the registration flow does it before the avatar exists),
// so Claude is only used a few calls at a time; beyond that, and whenever the model is unavailable,
// the word-matching planner answers instantly. Previews are not saved: claiming one is.
// at most 3 at a time and 40 in any ten minutes, however many people ask
// and after a call gives nothing usable (Claude down, timing out, declining), Claude is skipped for a minute
// instead of making every preview wait on it.
const islandModel = rateGate({ atOnce: 3, perWindow: 40, windowMs: 10 * 60_000, cooldownMs: 60_000 });
const islandCache = new Map();
function islandAnswers(input) {
  const answers = {
    name: text(input?.name, 30),
    personality: text(input?.personality, 500),
    hobbies: text(input?.hobbies, 200),
    world: text(input?.world, 300),
  };
  if (!answers.name || !answers.world)
    throw fail(400, 'Give a name (up to 30 characters) and describe your world (up to 300).');
  answers.personality ??= '';
  answers.hobbies ??= '';
  return answers;
}
export async function previewIsland(input) {
  const answers = islandAnswers(input);
  // rerolls cycle through 50 takes, so asking again and again cannot fill the cache
  const reroll = Number.isInteger(input?.reroll) && input.reroll >= 0 ? input.reroll % 50 : 0;
  const key = JSON.stringify([answers, reroll]);
  if (islandCache.has(key)) return islandCache.get(key);
  let island = null;
  if (islandModel.take()) {
    try {
      const made = await inventIsland(answers, reroll);
      island = cleanIsland(made && { ...made, seed: hashSeed(`${answers.name}|${answers.world}|${reroll}`) });
    } catch (e) {
      console.error('Island invention failed, using the planner:', e.message);
    } finally {
      islandModel.done();
    }
    // inventIsland returns null when the API errors or times out, so a missing island is the failure signal
    if (!island) islandModel.failed();
  }
  // Only Claude's islands are kept: a planner stand-in (model busy, over its limit or down) is cheap to
  // make again, and the next ask may get Claude's version.
  if (!island) return planIsland(answers, reroll);
  if (islandCache.size > 500) islandCache.delete(islandCache.keys().next().value);
  islandCache.set(key, island);
  return island;
}

// Claiming makes the island this avatar's own. Its world keeps working as before; the island is how it looks in 3D.
export function claimIsland(me, input) {
  const island = cleanIsland(input);
  if (!island) throw fail(400, 'That island recipe is not valid. Generate it again.');
  me.island = island;
  save();
  changed();
  return island;
}

// ponytail: the name is the only credential, so anyone who knows a name can log in as that avatar,
// read its feed and change its look and world. Add a PIN or a join code if that starts to matter.
// Logging in moves the avatar to this phone: the phone it was on before is logged out.
export function login(input) {
  const found = byName(text(input?.name, 30));
  if (!found) throw fail(404, 'There is no avatar with that name.');
  const token = randomBytes(24).toString('hex');
  found.tokenHash = hash(token);
  save();
  return token;
}

export function logout(me) {
  me.tokenHash = null;
  save();
}

export function setWorld(me, input) {
  const world = cleanWorld(input);
  if (!world) throw fail(400, 'Fill in every field: name up to 40 characters, descriptions up to 300.');
  me.world = world;
  save();
  changed();
}

export function setLook(me, input) {
  const look = cleanLook(input);
  if (!look) throw fail(400, 'Pick one of each part.');
  me.look = look;
  save();
  changed();
}

// Every 20 seconds avatars may walk to another world; the ones that meet get a short story.
async function run() {
  for (;;) {
    await sleep(TICK_MS, undefined, { ref: false }); // the server keeps the process up; tests can exit
    try {
      await Promise.all(
        tick(state).map(async ([a, b, host]) => {
          const key = bondKey(a.id, b.id);
          const before = state.bonds[key] ?? 0;
          const story = await tellMeeting(a, b, host, before);
          state.bonds[key] = before + 1;
          state.events.push({
            t: Date.now(),
            who: [...new Set([a.id, b.id, host.id])],
            text: story?.slice(0, 600) ?? `${a.name} and ${b.name} met in ${host.world.name} and got talking.`,
          });
        }),
      );
      state.events.splice(0, state.events.length - 2000);
      save();
      changed();
    } catch (e) {
      console.error(e);
    }
  }
}

// `npm run demo` fills an empty village with a few neighbours, so one person can watch it live.
if (process.argv.includes('--demo') && !Object.keys(state.avatars).length) {
  for (const [name, personality, hobbies] of [
    ['Mali', 'curious and talkative, always asking questions', 'street food, photography'],
    ['Tom', 'quiet, dry sense of humour', 'chess, old synthesizers'],
    ['Nok', 'energetic organiser who loves a plan', 'running, board games'],
    ['Aiko', 'dreamy and gentle', 'watercolours, gardening'],
    ['Sam', 'practical tinkerer', 'bikes, coffee'],
  ]) {
    const avatar = new Avatar({ name, personality, hobbies, look: randomLook() });
    avatar.world = plainWorld(avatar);
    avatar.island = planIsland({ name, personality, hobbies, world: hobbies });
    state.avatars[avatar.id] = avatar;
  }
}

run();
