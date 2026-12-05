# villagebkk

An AI avatar village. Each participant creates an avatar that stands in for them
(a character, a personality and hobbies). The avatar gets its own piece of the
village, wanders into other people's worlds on its own, and makes friends.
Participants follow along from a web page on their phone.

## Run it locally

Needs Node 22 or newer. Two terminals:

```bash
npm install
npm run demo     # API on :4000, with five neighbours so you can watch it alone
# or: npm run dev   (an empty village)

cd client
npm install
npm run dev      # the page on :5173
```

Open http://localhost:5173. The menu shows a registration QR on the left and a
button on the right that opens the 3D city. The QR carries the address the menu
was opened from, so on the big screen open it at `http://<your-computer's-IP>:5173`:
phones on the same Wi-Fi can then scan it.

The village is saved in `data/state.json`; delete that file to start over.

### Stories written by Claude (optional)

Without a key the village runs offline and uses short template sentences. To have
Claude invent each avatar's world and tell what happens when avatars meet, set a
key before starting the API:

```bash
export ANTHROPIC_API_KEY=...
npm run demo
```

Cost is bounded: one call per new avatar, and at most 3 calls per 20-second tick
however many avatars there are.

## How it works

Server (`src/`, Express: router → controller → provider → model):

- `providers/sim.provider.js`: the simulation. Every 20 seconds each avatar may
  walk to another world. Home and friends' worlds pull harder than strangers'. No AI here.
- `providers/llm.provider.js`: the two prompts (invent a world, tell a meeting),
  with the guardrails that keep stories friendly, since people read their avatar as themselves.
- `providers/village.provider.js`: the state, sign-up, login, the editors, and
  the loop that runs the simulation.
- `controllers/village.controller.js`: the HTTP side, including the live stream
  that pushes each phone its own view. A cookie ties a phone to its avatar.

Page (`client/src/`, React + Vite):

- `App.jsx`: the menu, character creation, login and the village.
- `look.js`: what a character can look like. The page builds its pickers from
  these lists and the server checks against them.
- `character.js`: the character builder's 3D side, in Three.js.
- `city/`: the 3D city at `/world` (`createCity.js` is the scene, `CityView.jsx` the React wrapper):
  restaurant, café, bakery, cinema, night market, an amusement park, and streets with traffic.
  Drag to rotate, pinch or scroll to zoom, and use the Night and Tour buttons. Add `?night=1` to start at night.

Design mockups are in `docs/design/`.

`npm test` runs the simulation and look tests. Browser tests for the city: with the dev
server running, `cd client && npm run test:e2e` (first time: `npx playwright install chromium`).

## Personal islands

Open http://localhost:5173/island to try it: describe a world and a 3D island is made for you, which you can
claim and walk on. See `docs/ISLAND.md` for how it works and how to hook it into the registration form.

## Not built yet

- Sign-up. `POST /api/avatars` is a mock: it checks the form and answers success, but
  creates no avatar. Until it is written, the only avatars are the demo neighbours
  (you can log in as one of them, for example `Mali`).
- A PIN or join code. Login asks only for the avatar's name, so anyone who knows
  a name can log in as that avatar.
- Characters walking around in the 3D city. Today it is a sample city: the live worlds only show to someone logged in.
- Serving the built page from the API for a deployment (today Vite serves it in dev).
