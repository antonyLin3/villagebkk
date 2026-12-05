import { useEffect, useRef, useState } from 'react';
import { THINGS, likesFrom } from '../things.js';
import { createInteractions } from './createInteractions.js';
import './interactions.css';

const hex = (c) => parseInt(c.slice(1), 16);
const shade = (c, k) => {
  const n = hex(c);
  const ch = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
// Lighten a colour towards white, so islands stay bright whatever palette the owner picked.
const mix = (c, k) => { const n = hex(c); const ch = (s) => Math.round(((n >> s) & 255) * (1 - k) + 255 * k); return (ch(16) << 16) | (ch(8) << 8) | ch(0); };
const seeded = (s) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
const EMOJI = { oven: ['🥐', 'loaf'], guitar: ['🎸', 'guitar'], telescope: ['🔭', 'book'], pond: ['🐟', 'pot'], tree: ['🌳', 'pot'], flowers: ['🌱', 'pot'], grill: ['🍜', 'bowl'], kite: ['🪁', 'loaf'], easel: ['🎨', 'camera'], bookshelf: ['📚', 'book'], lantern: ['📷', 'camera'] };

// Turns the live village (every world and its owner's look) into the people the module draws.
// The server's energy number sets how outgoing someone is; hobbies decide which things they love.
export function toPeople(village) {
  return village.worlds.map((w) => {
    const look = w.ownerLook ?? {};
    const types = Object.keys(THINGS);
    const n = seeded(w.owner);
    // Likes come from the hobbies they registered; only someone whose hobbies match no thing gets one picked for them.
    const fromHobbies = likesFrom(w.hobbies);
    const likes = (fromHobbies.length ? fromHobbies : [types[n % types.length]]).slice(0, 3);
    const extravert = w.energy ?? 0.5;
    const [emoji, prop] = EMOJI[likes[0]];
    const outfit = look.outfitColour ?? '#3a86ff';
    return {
      name: w.owner,
      color: outfit,
      grass: mix(w.ground, 0.55),
      hair: hex(look.hairColour ?? '#1f1a17'),
      skin: hex(look.skin ?? '#e8b98f'),
      extravert,
      hobby: (w.hobbies ?? 'their hobbies').split(',')[0].trim(),
      emoji,
      prop,
      likes,
      starter: likes.slice(0, 2).map((t) => [t]),
      shop: { sign: w.name, wall: shade(w.accent, 1), roof: shade(w.ground, 0.8), stripe: [hex(outfit), 0xffffff], signBg: w.ground, chimney: n % 2 === 0, lanterns: n % 3 === 0 ? 0xffd23f : 0 },
    };
  });
}

export default function InteractionsView() {
  const mount = useRef(null);
  const [village, setVillage] = useState();
  useEffect(() => {
    fetch('/api/village')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(setVillage)
      .catch(() => setVillage({ worlds: [], me: null }));
  }, []);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState('');
  // It starts from your own avatar: register or log in first, then your avatar is the hero here.
  const ready = village && village.me && village.worlds.length > 0;

  useEffect(() => {
    if (!ready) return undefined;
    const people = toPeople(village);
    const picked = localStorage.getItem('avatar-village-me');
    const hero = village.me?.name ?? (people.some((p) => p.name === picked) ? picked : people[0].name);
    const savedThings = Object.fromEntries(village.worlds.filter((w) => w.things?.length).map((w) => [w.owner, w.things]));
    let module;
    try {
      module = createInteractions(mount.current, people, {
        hero,
        canPick: !village.me,
        savedThings,
        saveThings: async (things) => {
          if (!village.me) return setNote('Watching only: log in to keep what you build.');
          const res = await fetch('/api/things', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ things }) });
          setNote(res.ok ? '' : 'Could not save your world. Try again.');
        },
        // What two avatars say comes from the server, written from their register-form answers.
        writeTalk: (meeting) =>
          fetch('/api/talk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(meeting) })
            .then((res) => (res.ok ? res.json() : null)),
      });
    } catch (err) {
      console.warn('Interactions unavailable:', err);
      setFailed(true);
      return undefined;
    }
    window.__interactions = module;
    // Who is in which world comes from the village server, which moves everyone every 20 seconds.
    const places = (v) => Object.fromEntries(v.worlds.flatMap((w) => (w.here ?? []).map((o) => [o.name, w.owner])));
    module.setPlaces(places(village));
    const poll = setInterval(() => {
      fetch('/api/village').then((res) => (res.ok ? res.json() : null)).then((v) => v && module.setPlaces(places(v))).catch(() => {});
    }, 5000);
    return () => { clearInterval(poll); module.dispose(); delete window.__interactions; };
    // Built once from the first snapshot; the module runs its own simulation from there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (village && !village.me)
    return (
      <main className="menu">
        <section>
          <h1>Start with your avatar</h1>
          <p className="dim">Register (or log in), and your avatar arrives here on its own island. People who like what you like come to meet it.</p>
          <a className="go" href="/register">Register</a>
          <a className="plain" href="/login">Log in with your avatar name</a>
        </section>
      </main>
    );
  if (village && !village.worlds.length) return <main><p><a href="/">← Menu</a></p><h1>Nobody lives here yet</h1><p className="dim">Start the API with <code>npm run demo</code> to get some neighbours.</p></main>;
  return (
    <>
      <div className="iv" ref={mount} />
      {failed && <main><h1>This device can't show the 3D village</h1><p className="dim">WebGL is turned off or unavailable.</p></main>}
      {note && <div className="iv-note">{note}</div>}
      <a className="iv-back" href="/">← Menu</a>
    </>
  );
}
