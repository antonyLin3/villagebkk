import { build, claimIsland, findByToken, login, logout, onChange, previewIsland, register, setLook, setThings, setWorld, talk, views } from '../providers/village.provider.js';

// Controller: HTTP in, HTTP out. No logic here.
// express.json() only parses JSON bodies, so a cross-site form post arrives empty and fails validation.
const whoami = (req) => findByToken(req.headers.cookie?.match(/(?:^|; )t=([0-9a-f]{48})(?:;|$)/)?.[1]);

// The cookie ties this phone to its avatar.
const signIn = (req, res, status, token) =>
  res
    .status(status)
    .cookie('t', token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      secure: req.headers['x-forwarded-proto'] === 'https',
    })
    .json({ ok: true });

// Each phone holds one open stream and gets the village as its own avatar sees it.
const streams = new Map(); // response -> avatar id (undefined for someone who has not joined)
function broadcast() {
  const open = [...streams];
  views(open.map(([, id]) => id)).forEach((view, i) => open[i][0].write(`data: ${JSON.stringify(view)}\n\n`));
}
onChange(broadcast);

export function getStream(req, res) {
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  const id = whoami(req)?.id;
  streams.set(res, id);
  req.on('close', () => streams.delete(res));
  res.write(`data: ${JSON.stringify(views([id])[0])}\n\n`);
}

export function createAvatar(req, res) {
  if (whoami(req)) return res.status(409).json({ error: 'You already have an avatar.' });
  signIn(req, res, 201, register(req.body));
}

// One snapshot of the village as this phone sees it. The interaction module only needs a starting
// point, and a plain request also gets through proxies that hold back streams.
export function getVillage(req, res) {
  res.set('cache-control', 'no-store').json(views([whoami(req)?.id])[0]);
}

// Logging in as another avatar logs this phone out of the one it had.
export function createLogin(req, res) {
  const before = whoami(req);
  const token = login(req.body);
  if (before && before !== findByToken(token)) logout(before);
  signIn(req, res, 200, token);
}

export function createLogout(req, res) {
  const me = whoami(req);
  if (me) logout(me);
  res.clearCookie('t').json({ ok: true });
}

const mine = (change) => (req, res) => {
  const me = whoami(req);
  if (!me) return res.status(401).json({ error: 'Create an avatar first.' });
  change(me, req.body);
  res.json({ ok: true });
};
export const putWorld = mine(setWorld);
export const postRebuild = mine(build);
export const putLook = mine(setLook);
export const putThings = mine(setThings);

// The lines two avatars say when they meet in the interaction module.
export async function createTalk(req, res) {
  res.json(await talk(req.body));
}


// Any phone can preview an island (registration does it before the avatar exists); only an avatar can claim one.
export async function createIslandPreview(req, res) {
  res.json(await previewIsland(req.body));
}
export function putIsland(req, res) {
  const me = whoami(req);
  if (!me) return res.status(401).json({ error: 'Create an avatar or log in before claiming an island.' });
  res.json(claimIsland(me, req.body));
}
