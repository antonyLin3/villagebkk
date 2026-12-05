import { findByToken, login, onChange, register, setLook, setThings, setWorld, talk, views } from '../providers/village.provider.js';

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

// MOCK: register() only checks the form, so there is no avatar to sign this phone in to yet.
export function createAvatar(req, res) {
  if (whoami(req)) return res.status(409).json({ error: 'You already have an avatar.' });
  register(req.body);
  res.status(201).json({ ok: true, mock: true });
}

// One snapshot of the village as this phone sees it. The interaction module only needs a starting
// point, and a plain request also gets through proxies that hold back streams.
export function getVillage(req, res) {
  res.set('cache-control', 'no-store').json(views([whoami(req)?.id])[0]);
}

export function createLogin(req, res) {
  signIn(req, res, 200, login(req.body));
}

const mine = (change) => (req, res) => {
  const me = whoami(req);
  if (!me) return res.status(401).json({ error: 'Create an avatar first.' });
  change(me, req.body);
  res.json({ ok: true });
};
export const putWorld = mine(setWorld);
export const putLook = mine(setLook);
export const putThings = mine(setThings);

// The lines two avatars say when they meet in the interaction module.
export async function createTalk(req, res) {
  res.json(await talk(req.body));
}
