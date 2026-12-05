import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { SKINS, HAIR, OUTFITS, ACCESSORIES, randomLook } from './look.js';
import { mountPreview, portrait } from './character.js';
import { planIsland } from './island/recipe.js';
import './app.css';

// Loaded only on its own page: the city is large, and its stylesheet takes over the whole screen.
const CityView = lazy(() => import('./city/CityView.jsx'));
const IslandPage = lazy(() => import('./island/IslandPage.jsx'));
const IslandView = lazy(() => import('./island/IslandView.jsx'));

function City({ avatars }) {
  const [health, setHealth] = useState('checking…');
  useEffect(() => {
    fetch('/health')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => setHealth(data.status))
      .catch(() => setHealth('offline'));
  }, []);
  return (
    <Suspense>
      <CityView status={health} avatars={avatars} />
    </Suspense>
  );
}

// One row of choices for a part of the character, built from the same lists the server checks against.
function Chips({ part, legend, values, swatches, look, setLook }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips">
        {values.map((value, i) => (
          <label key={value}>
            <input
              type="radio"
              name={part}
              value={value}
              aria-label={swatches ? `Tone ${i + 1}` : value}
              checked={look[part] === value}
              onChange={() => setLook({ ...look, [part]: value })}
            />
            {swatches ? <span className="swatch" style={{ background: value }} /> : <span>{value}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// A 3D character on a canvas you can turn. Redrawn only when the look really changes, since the
// live stream hands over a fresh copy of it every few seconds.
function usePreview(look) {
  const [webgl, setWebgl] = useState(true);
  const stage = useRef();
  const show = useRef();
  const key = JSON.stringify(look);
  useEffect(() => {
    if (!show.current) {
      try {
        show.current = mountPreview(stage.current);
      } catch {
        return setWebgl(false); // no WebGL: everything else still works
      }
    }
    show.current(look);
  }, [key]);
  return [stage, webgl];
}

// The character builder: the pickers and a 3D preview you can turn.
function Builder({ look, setLook }) {
  const [stage, webgl] = usePreview(look);

  const shade = (part, label) => (
    <label>
      {label}
      <input type="color" value={look[part]} onChange={(e) => setLook({ ...look, [part]: e.target.value })} />
    </label>
  );

  return (
    <fieldset>
      <legend>Your character</legend>
      <canvas
        className="stage"
        ref={stage}
        hidden={!webgl}
        role="img"
        tabIndex="0"
        aria-label="Your character in 3D. Drag, or use the left and right arrow keys, to turn it."
      />
      <Chips part="skin" legend="Skin" values={SKINS} swatches look={look} setLook={setLook} />
      <Chips part="hair" legend="Hair" values={HAIR} look={look} setLook={setLook} />
      {shade('hairColour', 'Hair colour')}
      <Chips part="outfit" legend="Outfit" values={OUTFITS} look={look} setLook={setLook} />
      {shade('outfitColour', 'Outfit colour')}
      <Chips part="accessory" legend="Extra" values={ACCESSORIES} look={look} setLook={setLook} />
      <button type="button" className="plain" onClick={() => setLook(randomLook())}>
        Surprise me
      </button>
    </fieldset>
  );
}

// Sends a form as JSON (plus anything in `extra`), then calls `done`.
function useSubmit(method, url, done) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e, extra) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(new FormData(e.target)), ...extra }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      done();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return [submit, busy, error];
}

const Send = ({ busy, error, children }) => (
  <>
    <button className="go" disabled={busy}>
      {children}
    </button>
    <p className="error" role="alert">
      {error}
    </p>
  </>
);

const Back = () => (
  <p>
    <a href="/">← Menu</a>
  </p>
);

function Menu({ me }) {
  // The QR opens the character creation page on a phone. A phone can't reach localhost,
  // so that is swapped for this machine's LAN address (set in vite.config.js).
  const register = `${location.origin.replace(/\/\/(localhost|127\.0\.0\.1)/, `//${__LAN_IP__}`)}/register`;
  return (
    <main className="menu">
      <section>
        <h1>Join the village</h1>
        <p className="dim">Scan with your phone to create your character.</p>
        <a className="qr" href="/register" aria-label="Register">
          <QRCodeSVG value={register} size={220} marginSize={2} />
        </a>
        <a className="go" href={me ? '/me' : '/register'}>
          {me ? 'My avatar' : 'Register'}
        </a>
        {me && (
          <a className="plain" href="/register">
            Create a new avatar
          </a>
        )}
        <a className="plain" href="/login">
          {me ? 'Log in as another avatar' : 'Log in with your avatar name'}
        </a>
      </section>
      <section>
        <h1>The Village</h1>
        <p className="dim">See everyone who lives here.</p>
        <a className="go" href="/world">
          Visualize the world
        </a>
      </section>
    </main>
  );
}

function Register({ done }) {
  const [submit, busy, error] = useSubmit('POST', '/api/avatars', done);
  return (
    <main>
      <Back />
      <h1>Create your avatar</h1>
      <p className="dim">
        It stands in for you: it gets its own piece of the village, wanders into other people's worlds, and makes
        friends while you watch. Already have one? <a href="/login">Log in</a>
      </p>
      <form className="card" onSubmit={submit}>
        <label htmlFor="r-name">Nickname</label>
        <input id="r-name" name="name" type="text" maxLength="30" required autoComplete="off" />
        <label htmlFor="r-appearance">What your avatar looks like</label>
        <textarea
          id="r-appearance"
          name="appearance"
          maxLength="300"
          required
          placeholder="A person, a creature, anything: a tall robot with a red scarf, a tiny green dragon…"
        />
        <p className="dim hint">It will be built out of blocks, in the village's voxel style.</p>
        <label htmlFor="r-personality">Personality</label>
        <textarea id="r-personality" name="personality" maxLength="500" required placeholder="How would a friend describe you?" />
        <label htmlFor="r-hobbies">Hobbies</label>
        <input id="r-hobbies" name="hobbies" type="text" maxLength="200" required placeholder="What do you love doing?" />
        <label htmlFor="r-world">Your world</label>
        <textarea
          id="r-world"
          name="worldType"
          maxLength="300"
          required
          placeholder="What kind of place does your avatar live in? A floating island of bookshops, a neon night market…"
        />
        <Send busy={busy} error={error}>
          Create my avatar
        </Send>
      </form>
    </main>
  );
}

function Login({ done }) {
  const [submit, busy, error] = useSubmit('POST', '/api/login', done);
  return (
    <main>
      <Back />
      <h1>Log in</h1>
      <p className="dim">
        Use the name you gave your avatar. New here? <a href="/register">Register</a>
      </p>
      <form className="card" onSubmit={submit}>
        <label htmlFor="l-name">Avatar name</label>
        <input id="l-name" name="name" type="text" maxLength="30" required autoComplete="off" />
        <Send busy={busy} error={error}>
          Log in
        </Send>
      </form>
    </main>
  );
}

// Every world is drawn from its id, so it looks the same on every screen, in the colours and landscape its owner chose.
function rng(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function art(w) {
  const r = rng(w.id);
  const n = (a, b) => +(a + r() * (b - a)).toFixed(1);
  const paint = `fill="${w.accent}" opacity="`;
  let s = `<rect width="100" height="100" fill="${w.ground}"/>`;
  if (w.shape === 'hills') for (let i = 0; i < 6; i++) s += `<circle cx="${n(0, 100)}" cy="${n(70, 110)}" r="${n(18, 40)}" ${paint}${n(0.25, 0.7)}"/>`;
  if (w.shape === 'islands') for (let i = 0; i < 7; i++) s += `<ellipse cx="${n(10, 90)}" cy="${n(10, 90)}" rx="${n(6, 18)}" ry="${n(4, 12)}" ${paint}${n(0.4, 0.9)}"/>`;
  if (w.shape === 'towers')
    for (let i = 0; i < 8; i++) {
      const h = n(20, 75);
      s += `<rect x="${n(0, 90)}" y="${100 - h}" width="${n(7, 14)}" height="${h}" ${paint}${n(0.35, 0.9)}"/>`;
    }
  if (w.shape === 'forest')
    for (let i = 0; i < 14; i++) {
      const x = n(5, 95), y = n(30, 98), z = n(6, 14);
      s += `<path d="M${x} ${y - z * 2}L${x - z} ${y}H${x + z}Z" ${paint}${n(0.35, 0.9)}"/>`;
    }
  return s;
}
// The colours and shape are checked by the server (and by the colour inputs in the editor) before they get here.
const Art = ({ world, ...props }) => (
  <svg viewBox="0 0 100 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art(world) }} {...props} />
);

// A panel that only builds its form when opened, so a live update cannot overwrite what its owner is typing.
function Editor({ summary, children }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="card" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{summary}</summary>
      {open && children(() => setOpen(false))}
    </details>
  );
}

function LookForm({ me, close }) {
  const [look, setLook] = useState(me.look);
  const [submit, busy, error] = useSubmit('PUT', '/api/look', close);
  return (
    <form onSubmit={(e) => submit(e, look)}>
      <Builder look={look} setLook={setLook} />
      <Send busy={busy} error={error}>
        Save my character
      </Send>
    </form>
  );
}

function WorldForm({ mine, close }) {
  const [draft, setDraft] = useState(mine);
  const [submit, busy, error] = useSubmit('PUT', '/api/world', close);
  return (
    <form onSubmit={submit} onInput={(e) => setDraft({ ...draft, [e.target.name]: e.target.value })}>
      <label htmlFor="w-name">Name</label>
      <input id="w-name" name="name" type="text" maxLength="40" required defaultValue={mine.name} />
      <label htmlFor="w-look">What it looks like</label>
      <textarea id="w-look" name="look" maxLength="300" required defaultValue={mine.look} />
      <label htmlFor="w-happens">What happens there</label>
      <textarea id="w-happens" name="happens" maxLength="300" required defaultValue={mine.happens} />
      <div className="pair">
        <div>
          <label htmlFor="w-ground">Ground colour</label>
          <input id="w-ground" name="ground" type="color" defaultValue={mine.ground} />
        </div>
        <div>
          <label htmlFor="w-accent">Feature colour</label>
          <input id="w-accent" name="accent" type="color" defaultValue={mine.accent} />
        </div>
      </div>
      <label htmlFor="w-shape">Landscape</label>
      <select id="w-shape" name="shape" defaultValue={mine.shape}>
        <option value="hills">Hills</option>
        <option value="islands">Islands</option>
        <option value="towers">Towers</option>
        <option value="forest">Forest</option>
      </select>
      <Art id="preview" world={draft} />
      <Send busy={busy} error={error}>
        Save my world
      </Send>
    </form>
  );
}

const Face = ({ avatar, className }) => {
  const url = portrait(avatar.look);
  return (
    <span className={className} title={avatar.name} style={url ? { backgroundImage: `url(${url})` } : null}>
      {url ? '' : avatar.name[0].toUpperCase()}
    </span>
  );
};

// An avatar, big and turnable, with where it is right now. Yours first; the arrows step through everyone else.
function Showcase({ me, worlds }) {
  const everyone = worlds.flatMap((w) =>
    w.here.map((a) => ({ ...a, where: w.id === a.id ? `At home in ${w.name}` : `Visiting ${w.name}` })),
  );
  const others = everyone.filter((a) => a.id !== me.id);
  const [seen, setSeen] = useState(-1); // -1 is you
  const shown = others[seen] ?? { ...me, ...everyone.find((a) => a.id === me.id), look: me.look };
  const step = (by) => setSeen((i) => ((i + 1 + by + others.length + 1) % (others.length + 1)) - 1);
  const [stage, webgl] = usePreview(shown.look);
  return (
    <section className="hero">
      <canvas
        className="stage"
        ref={stage}
        hidden={!webgl}
        role="img"
        tabIndex="0"
        aria-label={`${shown.name} in 3D. Drag, or use the left and right arrow keys, to turn it.`}
      />
      {others.length > 0 && (
        <>
          <button type="button" className="hero-arrow prev" aria-label="Previous avatar" onClick={() => step(-1)}>
            ‹
          </button>
          <button type="button" className="hero-arrow next" aria-label="Next avatar" onClick={() => step(1)}>
            ›
          </button>
        </>
      )}
      <div className="hero-info" aria-live="polite">
        <h1>{shown.name}</h1>
        <p className="dim">{shown.where}</p>
        {seen >= 0 && (
          <button type="button" className="hero-back" onClick={() => setSeen(-1)}>
            Back to me
          </button>
        )}
        {seen < 0 && me.building && (
          <p className="dim" role="status">
            Claude is building your character and world. They will appear here in about half a minute.
          </p>
        )}
      </div>
    </section>
  );
}

// The latest thing your avatar did, in one line. Open it for the rest.
function Log({ me, events }) {
  const [latest, ...older] = events;
  const time = (e) => new Date(e.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (!latest) return <p className="card log dim">{me.name} is settling in. The first stories will show up here soon.</p>;
  return (
    <details className="card log">
      <summary aria-live="polite">
        <time>{time(latest)}</time>
        <span>{latest.text}</span>
      </summary>
      {older.length > 0 && (
        <ul id="feed">
          {older.map((e, i) => (
            <li key={older.length - i}>
              <time>{time(e)}</time>
              {e.text}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

// The village. Everyone sees the worlds and who is in them; someone with an avatar also sees
// what it has been up to, its friends, and the two editors.
// Only someone with an avatar gets here now: without one, /world shows the 3D city instead.
function Village({ village }) {
  const [selected, setSelected] = useState();
  const { me, worlds, events, friends } = village;
  const mine = me && worlds.find((w) => w.id === me.id);
  const shown = worlds.find((w) => w.id === selected);
  const shownCard = useRef();
  // One tap on a world opens it in 3D: bring it into view.
  useEffect(() => {
    if (selected) shownCard.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selected]);

  return (
    <main className={me ? 'me' : 'wide'}>
      <Back />
      {me ? (
        <>
          <Showcase me={me} worlds={worlds} />
          <a className="go enter" href="/world">
            Enter the world
          </a>
          <h2>Latest</h2>
          <Log me={me} events={events} />
        </>
      ) : (
        <h1>The Village</h1>
      )}

      {me && <h2>The village</h2>}
      {!worlds.length && <p className="dim">Nobody lives here yet.</p>}
      {worlds.length > 0 && <p className="dim">Tap a world to see it in 3D.</p>}
      <div id="grid">
        {worlds.map((w) => (
          <button
            key={w.id}
            type="button"
            className="plot"
            aria-pressed={w.id === selected}
            aria-label={`${w.name}, ${w.owner}'s world`}
            onClick={() => setSelected(w.id === selected ? null : w.id)}
          >
            <Art world={w} />
            <span className="here">
              {w.here.map((a) => (
                <Face key={a.id} avatar={a} className={a.id === me?.id ? 'dot me' : 'dot'} />
              ))}
            </span>
            <span className="name">{w.name}</span>
          </button>
        ))}
      </div>
      {shown && (
        <div className="card" id="shown-world" ref={shownCard} style={{ marginTop: 10 }}>
          <Suspense fallback={<div className="island-stage village-island" />}>
            <IslandView
              className="village-island"
              embedded
              recipe={
                // Worlds made before islands existed get one planned from what their world is like.
                shown.island ??
                planIsland({ name: shown.owner, world: `${shown.name} ${shown.look}`, hobbies: shown.happens })
              }
              visitors={shown.here}
            />
          </Suspense>
          <strong>{shown.name}</strong>
          <span className="dim"> · {shown.owner}'s world</span>
          <p>{shown.look}</p>
          <p>{shown.happens}</p>
          <p className="dim" style={{ margin: 0 }}>
            {shown.here.length ? `Here now: ${shown.here.map((a) => a.name).join(', ')}` : 'Nobody is here right now.'}
          </p>
        </div>
      )}

      {me && (
        <>
          <h2>Friends</h2>
          <div className="card">
            <ul id="friends">
              {friends.map((f) => (
                <li key={f.name}>
                  <span>{f.name}</span>
                  <span className="dim">met {f.met}×</span>
                </li>
              ))}
              {!friends.length && <li className="dim">No friends yet.</li>}
            </ul>
          </div>

          {/* A character Claude built from a description has no parts to pick from. */}
          {!me.look.boxes && (
            <>
              <h2>Your character</h2>
              <Editor summary="Change how you look">{(close) => <LookForm me={me} close={close} />}</Editor>
            </>
          )}

          <h2>Your world</h2>
          <Editor summary="Change how it looks and what happens there">
            {(close) => <WorldForm mine={mine} close={close} />}
          </Editor>

          {me.prompted && (
            <button type="button" className="plain" disabled={me.building} onClick={() => fetch('/api/rebuild', { method: 'POST' })}>
              {me.building ? 'Building…' : 'Build my character and world again'}
            </button>
          )}
          <button type="button" className="plain" onClick={() => fetch('/api/logout', { method: 'POST' }).then(() => location.assign('/'))}>
            Log out
          </button>
        </>
      )}
    </main>
  );
}

export default function App() {
  // One live stream carries everything: who this phone is, every world, and its own feed.
  const [village, setVillage] = useState();
  useEffect(() => {
    const stream = new EventSource('/api/stream');
    stream.onmessage = (e) => setVillage(JSON.parse(e.data));
    return () => stream.close();
  }, []);
  const toMe = () => location.assign('/me'); // a fresh page reconnects the stream as the new avatar

  // ponytail: six pages told apart by the address, with plain links between them. Add a router if this grows.
  const page = location.pathname;
  if (page === '/world') return <City avatars={village?.worlds.flatMap((w) => w.here)} />;
  if (page === '/island') return village === undefined ? null : <Suspense><IslandPage village={village} /></Suspense>;
  if (!['/register', '/login', '/me'].includes(page)) return <Menu me={village?.me} />;
  if (!village) return null;
  // The login and register forms always show, so someone with an avatar can switch to another one or make a new one.
  if (page === '/login') return <Login done={toMe} />;
  if (page === '/register') return <Register done={toMe} />;
  return village.me ? <Village village={village} /> : <Login done={toMe} />;
}
