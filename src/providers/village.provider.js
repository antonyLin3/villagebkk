import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { Avatar } from '../models/avatar.model.js';
import { tick, bondKey } from './sim.provider.js';
import { tellMeeting, inventIsland, SHAPES } from './llm.provider.js';
import { planIsland, cleanIsland, hashSeed } from '../../client/src/island/recipe.js';
// The page builds its pickers from the same lists, so the two cannot drift apart.
import { cleanLook, randomLook, colour } from '../../client/src/look.js';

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
    look: 'A quiet corner of the village.',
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
      me: me ? { id, name: me.name, look: me.look, island: me.island ?? null } : null,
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

// MOCK: checks the form and answers as if it worked, but creates nothing.
// The real sign-up is not written yet. It should build the Avatar, give it a world
// (inventWorld from llm.provider.js, or plainWorld when the model is unavailable), keep it in
// state.avatars, save, call changed(), and return a token the way login() does.
export function register(input) {
  const name = text(input?.name, 30);
  const nationality = text(input?.nationality, 60);
  const personality = text(input?.personality, 500);
  const hobbies = text(input?.hobbies, 200);
  if (!name || !nationality || !personality || !hobbies)
    throw fail(400, 'Fill in a name (up to 30 characters), a nationality (up to 60), a personality (up to 500) and hobbies (up to 200).');
  if (!cleanLook(input)) throw fail(400, 'Pick a look for your character.');
  if (byName(name)) throw fail(409, 'That name is taken. Pick another one.'); // people log in with it
}

// Island recipes. Anyone can ask for a preview (the registration flow does it before the avatar exists),
// so Claude is only used a few calls at a time; beyond that, and whenever the model is unavailable,
// the word-matching planner answers instantly. Previews are not saved: claiming one is.
const ISLAND_AI_AT_ONCE = 3;
const ISLAND_AI_PER_WINDOW = 40; // and at most this many per window, however many people ask
const ISLAND_AI_WINDOW_MS = 10 * 60_000;
let islandCalls = 0;
let windowStart = 0, windowCalls = 0;
function mayAskModel() {
  const now = Date.now();
  if (now - windowStart > ISLAND_AI_WINDOW_MS) { windowStart = now; windowCalls = 0; }
  if (islandCalls >= ISLAND_AI_AT_ONCE || windowCalls >= ISLAND_AI_PER_WINDOW) return false;
  windowCalls++;
  return true;
}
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
  if (mayAskModel()) {
    islandCalls++;
    try {
      const made = await inventIsland(answers, reroll);
      island = cleanIsland(made && { ...made, seed: hashSeed(`${answers.name}|${answers.world}|${reroll}`) });
    } catch (e) {
      console.error('Island invention failed, using the planner:', e.message);
    } finally {
      islandCalls--;
    }
  }
  island ??= planIsland(answers, reroll);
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
    await sleep(TICK_MS);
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
    const avatar = new Avatar({ name, nationality: 'Demo', personality, hobbies, look: randomLook() });
    avatar.world = plainWorld(avatar);
    avatar.island = planIsland({ name, personality, hobbies, world: hobbies });
    state.avatars[avatar.id] = avatar;
  }
}

run();
