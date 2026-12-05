# villagebkk

An AI avatar village. Each participant creates an avatar that stands in for them
(a nickname, a description of what it looks like, a personality, hobbies and the kind of world it lives in). The avatar gets its own piece of the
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

### Connecting Claude

Claude builds each new avatar's voxel character from the participant's description, invents its
world from the kind of world they asked for, and tells what happens when avatars meet. Without a
key the village still runs: new avatars get a stand-in character and world, and stories are short
template sentences.

Put the key in a `.env` file next to `package.json` (git ignores it; `.env.example` shows the shape):

```bash
ANTHROPIC_API_KEY=sk-ant-...
```

The API reads it when it starts, so restart the API after changing it.

Cost: two calls per build of an avatar (the character is the big one), and at most 3 calls per 20-second
tick however many avatars there are. An avatar can be built 4 times in all, and the whole village
300 times a day (`BUILDS_PER_DAY`); past that, new avatars keep a stand-in character and world.

## How it works

Server (`src/`, Express: router → controller → provider → model):

- `providers/sim.provider.js`: the simulation. Every 20 seconds each avatar may
  walk to another world. Home and friends' worlds pull harder than strangers'. No AI here.
- `providers/llm.provider.js`: the three prompts (build a character, invent a world,
  tell a meeting), with the guardrails that keep stories friendly, since people read their avatar as themselves.
- `providers/village.provider.js`: the state, sign-up, login, the editors, and
  the loop that runs the simulation.
- `controllers/village.controller.js`: the HTTP side, including the live stream
  that pushes each phone its own view. A cookie ties a phone to its avatar.

Page (`client/src/`, React + Vite):

- `App.jsx`: the menu, character creation, login and the village.
- `look.js`: what a character can look like: boxes on a voxel grid for one Claude built, or picker
  parts for the demo neighbours and stand-ins. The server checks both against it.
- `character.js`: draws either kind of character in Three.js.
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

- A PIN or join code. Login asks only for the avatar's name, so anyone who knows
  a name can log in as that avatar.
- Avatars moving between worlds in the 3D city. Today every avatar strolls round the central plaza under its name, wherever the simulation says it is.
- Serving the built page from the API for a deployment (today Vite serves it in dev).
